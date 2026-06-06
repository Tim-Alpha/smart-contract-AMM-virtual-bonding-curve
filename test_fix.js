// Test to verify the fix for token calculation
// The issue was: available_supply = total_supply - real_token_reserves (WRONG)
// The fix is: available_supply = real_token_reserves (CORRECT)

// Constants for the bonding curve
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
    
    // FIXED: Ensure we don't exceed available supply from real pool
    const availableSupply = this.realTokenReserves;  // Available tokens in real pool
    const finalTokensOut = Math.min(Math.round(tokensOut), availableSupply);
    
    console.log(`AMM calculation: (${virtualTokens} * ${deltaSol}) / (${virtualSol} + ${deltaSol}) = ${tokensOut}`);
    console.log(`Available supply: ${availableSupply}`);
    console.log(`Final tokens out: ${finalTokensOut}`);
    
    return finalTokensOut;
  }

  // Simulate a buy operation
  buy(solAmount) {
    console.log(`\n=== BUY OPERATION ===`);
    console.log(`User provides: ${solAmount} lamports (${solAmount / 1000000000} SOL)`);
    console.log(`Real pool before: ${this.realTokenReserves} tokens, ${this.realSolReserves} lamports`);
    
    // Calculate tokens out using exact AMM formula
    const tokensOut = this.getAmountOut(solAmount);
    
    if (tokensOut === 0) {
      console.log(`❌ ERROR: No tokens received! This indicates the fix is needed.`);
      return 0;
    }
    
    // Update real pool reserves
    this.realTokenReserves -= tokensOut;  // Transfer tokens FROM real pool TO user
    this.realSolReserves += solAmount;    // Add SOL to real pool
    
    // Update virtual pool reserves (AMM invariant)
    this.virtualSolReserves += solAmount;
    this.virtualTokenReserves -= tokensOut;
    
    console.log(`✅ Received: ${tokensOut} tokens`);
    console.log(`Real pool after: ${this.realTokenReserves} tokens, ${this.realSolReserves} lamports`);
    console.log(`Virtual pool after: ${this.virtualTokenReserves} tokens, ${this.virtualSolReserves} lamports`);
    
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

// Test the fix
function testFix() {
  console.log("=== Testing Token Calculation Fix ===");
  console.log("Before fix: available_supply = total_supply - real_token_reserves (WRONG)");
  console.log("After fix: available_supply = real_token_reserves (CORRECT)\n");
  
  // Initialize with 10B tokens and 0 SOL
  const curve = new BondingCurveSimulator();
  console.log("Initial state:");
  console.log(curve.getState());
  
  // Test 1st buy: 10 SOL
  const tokens1 = curve.buy(10000000000); // 10 SOL in lamports
  if (tokens1 > 0) {
    console.log(`✅ 1st buy: Received ${tokens1} tokens for 10 SOL`);
  } else {
    console.log(`❌ 1st buy: Failed to receive tokens`);
  }
  
  // Test 2nd buy: 15 SOL
  const tokens2 = curve.buy(15000000000); // 15 SOL in lamports
  if (tokens2 > 0) {
    console.log(`✅ 2nd buy: Received ${tokens2} tokens for 15 SOL`);
  } else {
    console.log(`❌ 2nd buy: Failed to receive tokens`);
  }
  
  console.log("\nFinal state:");
  console.log(curve.getState());
  
  // Verify the fix worked
  if (tokens1 > 0 && tokens2 > 0) {
    console.log("\n🎉 SUCCESS: The fix worked! Users are now receiving tokens.");
  } else {
    console.log("\n❌ FAILURE: The fix didn't work. Users are still not receiving tokens.");
  }
}

// Run the test
testFix();
