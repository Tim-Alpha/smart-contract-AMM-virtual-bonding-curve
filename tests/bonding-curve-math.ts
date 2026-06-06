import { BN } from '@coral-xyz/anchor';

// Constants for the new bonding curve
const TOTAL_SUPPLY = new BN(10_000_000_000_000_000);  // 10B tokens with 6 decimals
const VIRTUAL_SOL_RESERVES = new BN(10_000_000_000_000);  // 10K SOL in lamports
const VIRTUAL_TOKEN_RESERVES = new BN(10_000_000_000_000_000);  // 10B tokens with 6 decimals

export class BondingCurveSimulator {
  // State variables
  realTokenReserves: BN;
  realSolReserves: BN;
  virtualTokenReserves: BN;
  virtualSolReserves: BN;

  constructor(initialTokenReserves = TOTAL_SUPPLY, initialSolReserves = new BN(0)) {
    this.realTokenReserves = initialTokenReserves;
    this.realSolReserves = initialSolReserves;
    this.virtualTokenReserves = VIRTUAL_TOKEN_RESERVES;
    this.virtualSolReserves = VIRTUAL_SOL_RESERVES;
  }

  // Calculate tokens out for given SOL input using virtual pool AMM
  getAmountOut(deltaY: BN): BN {
    console.log(`getAmountOut - SOL input (lamports): ${deltaY.toString()}`);
    
    if (deltaY.eq(new BN(0))) {
      return new BN(0);
    }
    
    // AMM formula: (virtual_token_reserves - dx) * (virtual_sol_reserves + dy) = k
    // Where k = virtual_token_reserves * virtual_sol_reserves (constant product)
    // Solving for dx: dx = virtual_token_reserves - (k / (virtual_sol_reserves + dy))
    
    const virtualTokens = Number(this.virtualTokenReserves.toString());
    const virtualSol = Number(this.virtualSolReserves.toString());
    const dy = Number(deltaY.toString());
    
    // Calculate constant k
    const k = virtualTokens * virtualSol;
    
    // Calculate tokens out
    const newVirtualSol = virtualSol + dy;
    const newVirtualTokens = k / newVirtualSol;
    const dx = virtualTokens - newVirtualTokens;
    
    // Ensure we don't exceed available supply from real pool
    const availableSupply = TOTAL_SUPPLY.sub(this.realTokenReserves);
    const tokensOut = Math.min(Math.round(dx), Number(availableSupply.toString()));
    
    console.log(`getAmountOut - Tokens out: ${tokensOut}`);
    return new BN(tokensOut);
  }

  // Calculate SOL out for given token input using virtual pool AMM
  getFundsReceived(deltaX: BN): BN {
    console.log(`getFundsReceived - Token input: ${deltaX.toString()}`);
    
    if (deltaX.eq(new BN(0)) || deltaX.gt(this.realTokenReserves)) {
      throw new Error("Invalid token amount");
    }
    
    // AMM formula: (virtual_token_reserves + dx) * (virtual_sol_reserves - dy) = k
    // Where k = virtual_token_reserves * virtual_sol_reserves (constant product)
    // Solving for dy: dy = virtual_sol_reserves - (k / (virtual_token_reserves + dx))
    
    const virtualTokens = Number(this.virtualTokenReserves.toString());
    const virtualSol = Number(this.virtualSolReserves.toString());
    const dx = Number(deltaX.toString());
    
    // Calculate constant k
    const k = virtualTokens * virtualSol;
    
    // Calculate SOL out
    const newVirtualTokens = virtualTokens + dx;
    const newVirtualSol = k / newVirtualTokens;
    const dy = virtualSol - newVirtualSol;
    
    // Convert to BN, ensuring we don't exceed available SOL from real pool
    const solOut = Math.min(Math.round(dy), Number(this.realSolReserves.toString()));
    
    console.log(`getFundsReceived - SOL out (lamports): ${solOut}`);
    return new BN(solOut);
  }

  // Calculate SOL input needed for a specific token output using virtual pool AMM
  getSolInputForTokens(tokenAmount: BN): BN {
    console.log(`getSolInputForTokens - Token amount: ${tokenAmount.toString()}`);
    
    if (tokenAmount.eq(new BN(0))) {
      return new BN(0);
    }
    
    // Check if requested amount exceeds available supply from real pool
    const availableSupply = TOTAL_SUPPLY.sub(this.realTokenReserves);
    if (tokenAmount.gt(availableSupply)) {
      throw new Error("Insufficient token supply");
    }
    
    // AMM formula: (virtual_token_reserves - dx) * (virtual_sol_reserves + dy) = k
    // Where k = virtual_token_reserves * virtual_sol_reserves (constant product)
    // Solving for dy: dy = (k / (virtual_token_reserves - dx)) - virtual_sol_reserves
    
    const virtualTokens = Number(this.virtualTokenReserves.toString());
    const virtualSol = Number(this.virtualSolReserves.toString());
    const dx = Number(tokenAmount.toString());
    
    // Calculate SOL input needed
    const k = virtualTokens * virtualSol;
    const newVirtualTokens = virtualTokens - dx;
    const newVirtualSol = k / newVirtualTokens;
    const dy = newVirtualSol - virtualSol;
    
    // Convert to BN
    const solInput = Math.round(dy);
    
    console.log(`getSolInputForTokens - SOL input needed: ${solInput}`);
    return new BN(solInput);
  }

  // Update virtual pool reserves after a trade (this maintains the AMM invariant)
  updateVirtualReserves(solDelta: number, tokenDelta: number): void {
    // Update virtual SOL reserves
    if (solDelta > 0) {
      this.virtualSolReserves = this.virtualSolReserves.add(new BN(solDelta));
    } else {
      this.virtualSolReserves = this.virtualSolReserves.sub(new BN(-solDelta));
    }
    
    // Update virtual token reserves
    if (tokenDelta > 0) {
      this.virtualTokenReserves = this.virtualTokenReserves.add(new BN(tokenDelta));
    } else {
      this.virtualTokenReserves = this.virtualTokenReserves.sub(new BN(-tokenDelta));
    }
  }

  // Update real pool reserves
  updateRealReserves(solReserves: BN, tokenReserves: BN): void {
    this.realSolReserves = solReserves;
    this.realTokenReserves = tokenReserves;
  }

  // Simulate a buy operation
  buy(solAmount: BN): BN {
    console.log(`\n=== BUY OPERATION ===`);
    console.log(`User provides: ${solAmount.toString()} lamports`);
    
    // Calculate tokens out using virtual pool AMM
    const tokensOut = this.getAmountOut(solAmount);
    
    // Update real pool reserves
    const newTokenReserves = this.realTokenReserves.sub(tokensOut);
    const newSolReserves = this.realSolReserves.add(solAmount);
    this.updateRealReserves(newSolReserves, newTokenReserves);
    
    // Update virtual pool reserves (AMM invariant)
    // Virtual SOL increases by SOL amount, Virtual tokens decrease by token amount
    this.updateVirtualReserves(Number(solAmount.toString()), -Number(tokensOut.toString()));
    
    console.log(`Real pool updated: ${newTokenReserves.toString()} tokens, ${newSolReserves.toString()} lamports`);
    console.log(`Virtual pool updated: ${this.virtualTokenReserves.toString()} tokens, ${this.virtualSolReserves.toString()} lamports`);
    
    return tokensOut;
  }

  // Simulate a sell operation
  sell(tokenAmount: BN): BN {
    console.log(`\n=== SELL OPERATION ===`);
    console.log(`User provides: ${tokenAmount.toString()} tokens`);
    
    // Calculate SOL out using virtual pool AMM
    const solOut = this.getFundsReceived(tokenAmount);
    
    // Update real pool reserves
    const newTokenReserves = this.realTokenReserves.add(tokenAmount);
    const newSolReserves = this.realSolReserves.sub(solOut);
    this.updateRealReserves(newSolReserves, newTokenReserves);
    
    // Update virtual pool reserves (AMM invariant)
    // Virtual SOL decreases by SOL amount, Virtual tokens increase by token amount
    this.updateVirtualReserves(-Number(solOut.toString()), Number(tokenAmount.toString()));
    
    console.log(`Real pool updated: ${newTokenReserves.toString()} tokens, ${newSolReserves.toString()} lamports`);
    console.log(`Virtual pool updated: ${this.virtualTokenReserves.toString()} tokens, ${this.virtualSolReserves.toString()} lamports`);
    
    return solOut;
  }

  // Get current state
  getState(): string {
    return `
Current State:
  Real Pool: ${this.realTokenReserves.toString()} tokens, ${this.realSolReserves.toString()} lamports
  Virtual Pool: ${this.virtualTokenReserves.toString()} tokens, ${this.virtualSolReserves.toString()} lamports
  Available Supply: ${TOTAL_SUPPLY.sub(this.realTokenReserves).toString()} tokens
    `;
  }
}

// Test the new bonding curve implementation
export function testNewBondingCurve(): void {
  console.log("=== Testing New Virtual Pool AMM Bonding Curve ===\n");
  
  // Initialize with 10B tokens and 0 SOL
  const curve = new BondingCurveSimulator();
  console.log("Initial state:");
  console.log(curve.getState());
  
  // Test 1st buy: 10 SOL
  const tokens1 = curve.buy(new BN(10_000_000_000)); // 10 SOL in lamports
  console.log(`1st buy: Received ${tokens1.toString()} tokens for 10 SOL`);
  
  // Test 2nd buy: 15 SOL
  const tokens2 = curve.buy(new BN(15_000_000_000)); // 15 SOL in lamports
  console.log(`2nd buy: Received ${tokens2.toString()} tokens for 15 SOL`);
  
  // Test 3rd buy: 25 SOL
  const tokens3 = curve.buy(new BN(25_000_000_000)); // 25 SOL in lamports
  console.log(`3rd buy: Received ${tokens3.toString()} tokens for 25 SOL`);
  
  // Test sell: 1000 tokens
  const solOut = curve.sell(new BN(1_000_000_000)); // 1000 tokens with 6 decimals
  console.log(`Sell: Received ${solOut.toString()} lamports for 1000 tokens`);
  
  console.log("\nFinal state:");
  console.log(curve.getState());
  
  // Verify AMM invariant is maintained
  const k = curve.virtualTokenReserves.mul(curve.virtualSolReserves);
  console.log(`\nAMM Invariant (k): ${k.toString()}`);
  console.log(`Initial k: ${VIRTUAL_TOKEN_RESERVES.mul(VIRTUAL_SOL_RESERVES).toString()}`);
  console.log(`Invariant maintained: ${k.eq(VIRTUAL_TOKEN_RESERVES.mul(VIRTUAL_SOL_RESERVES))}`);
}

