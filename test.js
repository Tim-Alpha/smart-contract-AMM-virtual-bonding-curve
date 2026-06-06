// Simple test script for the new bonding curve implementation
// Testing exact AMM formulas: dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL) for buys
// and dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens) for sells

// Constants for the new bonding curve (exact specifications)
const TOTAL_SUPPLY = 1000000000000000000;  // 10B tokens with 6 decimals
const VIRTUAL_SOL_RESERVES = 10000000000000;  // 10K SOL in lamports
const VIRTUAL_TOKEN_RESERVES = 1000000000000000000;  // 10B tokens with 6 decimals

class BondingCurveSimulator {
  constructor() {
    this.realTokenReserves = TOTAL_SUPPLY;  // Start with all tokens in real pool
    this.realSolReserves = 0;
    this.virtualTokenReserves = VIRTUAL_TOKEN_RESERVES;
    this.virtualSolReserves = VIRTUAL_SOL_RESERVES;
  }

  // Calculate tokens out for given SOL input using exact AMM formula
  // dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)
  getAmountOut(deltaY) {
    if (deltaY === 0) {
      return 0;
    }
    
    // Exact AMM formula: dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)
    const virtualTokens = this.virtualTokenReserves;
    const virtualSol = this.virtualSolReserves;
    const deltaSol = deltaY;
    
    // Calculate tokens out using the exact formula
    const tokensOut = (virtualTokens * deltaSol) / (virtualSol + deltaSol);
    
    // Ensure we don't exceed available supply from real pool
    const availableSupply = this.realTokenReserves;  // Available tokens in real pool
    const finalTokensOut = Math.min(Math.round(tokensOut), availableSupply);
    
    return finalTokensOut;
  }

  // Calculate SOL out for given token input using exact AMM formula
  // dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)
  getFundsReceived(deltaX) {
    if (deltaX === 0 || deltaX > this.realSolReserves) {
      throw new Error("Invalid token amount");
    }
    
    // Exact AMM formula: dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)
    const virtualTokens = this.virtualTokenReserves;
    const virtualSol = this.virtualSolReserves;
    const deltaTokens = deltaX;
    
    // Calculate SOL out using the exact formula
    const solOut = (virtualSol * deltaTokens) / (virtualTokens + deltaTokens);
    
    // Convert to integer, ensuring we don't exceed available SOL from real pool
    const finalSolOut = Math.min(Math.round(solOut), this.realSolReserves);
    
    return finalSolOut;
  }

  // Update virtual pool reserves after a trade
  updateVirtualReserves(solDelta, tokenDelta) {
    this.virtualSolReserves += solDelta;
    this.virtualTokenReserves += tokenDelta;
  }

  // Simulate a buy operation
  buy(solAmount) {
    console.log(`\n=== BUY OPERATION ===`);
    console.log(`User provides: ${solAmount} lamports (${solAmount / 1000000000} SOL)`);
    
    // Calculate tokens out using exact AMM formula
    const tokensOut = this.getAmountOut(solAmount);
    
    // Update real pool reserves
    this.realTokenReserves -= tokensOut;  // Transfer tokens FROM real pool TO user
    this.realSolReserves += solAmount;    // Add SOL to real pool
    
    // Update virtual pool reserves (AMM invariant)
    // Virtual SOL increases by SOL amount, Virtual tokens decrease by token amount
    this.updateVirtualReserves(solAmount, -tokensOut);
    
    console.log(`Received: ${tokensOut} tokens`);
    console.log(`Real pool: ${this.realTokenReserves} tokens, ${this.realSolReserves} lamports`);
    console.log(`Virtual pool: ${this.virtualTokenReserves} tokens, ${this.virtualSolReserves} lamports`);
    
    return tokensOut;
  }

  // Get current state
  getState() {
    return `
Current State:
  Real Pool: ${this.realTokenReserves} tokens, ${this.realSolReserves} lamports
  Virtual Pool: ${this.virtualTokenReserves} tokens, ${this.virtualSolReserves} lamports
  Available Supply: ${this.realTokenReserves} tokens
    `;
  }
}

// Test the exact AMM formulas
function testExactAMMFormulas() {
  console.log("=== Testing Exact AMM Formulas ===");
  console.log("Buy: dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)");
  console.log("Sell: dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)\n");
  
  // Initialize with 10B tokens and 0 SOL
  const curve = new BondingCurveSimulator();
  console.log("Initial state:");
  console.log(curve.getState());
  
  // Test 1st buy: 10 SOL
  const tokens1 = curve.buy(10000000000); // 10 SOL in lamports
  console.log(`1st buy: Received ${tokens1} tokens for 10 SOL`);
  
  // Test 2nd buy: 15 SOL
  const tokens2 = curve.buy(15000000000); // 15 SOL in lamports
  console.log(`2nd buy: Received ${tokens2} tokens for 15 SOL`);
  
  // Test 3rd buy: 25 SOL
  const tokens3 = curve.buy(25000000000); // 25 SOL in lamports
  console.log(`3rd buy: Received ${tokens3} tokens for 25 SOL`);
  
  console.log("\nFinal state:");
  console.log(curve.getState());
  
  // Verify the exact formulas work
  console.log("\n=== Formula Verification ===");
  
  // Test buy formula: dx = (Virtual_Tokens * ΔSOL) / (Virtual_SOL + ΔSOL)
  const testSol = 1000000000; // 1 SOL
  const expectedTokens = Math.round((VIRTUAL_TOKEN_RESERVES * testSol) / (VIRTUAL_SOL_RESERVES + testSol));
  console.log(`Buy formula test: dx = (${VIRTUAL_TOKEN_RESERVES} * ${testSol}) / (${VIRTUAL_SOL_RESERVES} + ${testSol}) = ${expectedTokens} tokens`);
  
  // Test sell formula: dy = (Virtual_SOL * ΔTokens) / (Virtual_Tokens + ΔTokens)
  const testTokens = 1000000000; // 1000 tokens with 6 decimals
  const expectedSol = Math.round((VIRTUAL_SOL_RESERVES * testTokens) / (VIRTUAL_TOKEN_RESERVES + testTokens));
  console.log(`Sell formula test: dy = (${VIRTUAL_SOL_RESERVES} * ${testTokens}) / (${VIRTUAL_TOKEN_RESERVES} + ${testTokens}) = ${expectedSol} lamports`);
  
  // Calculate price impact
  const initialPrice = VIRTUAL_SOL_RESERVES / VIRTUAL_TOKEN_RESERVES;
  const finalPrice = curve.virtualSolReserves / curve.virtualTokenReserves;
  console.log(`\nPrice Analysis:`);
  console.log(`Initial price: ${initialPrice} lamports per token`);
  console.log(`Final price: ${finalPrice} lamports per token`);
  console.log(`Price change: ${((finalPrice - initialPrice) / initialPrice * 100).toFixed(2)}%`);
}

// Run the test
testExactAMMFormulas();
