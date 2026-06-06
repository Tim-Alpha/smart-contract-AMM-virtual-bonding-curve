// src/utils.ts

import { PublicKey } from '@solana/web3.js'
import { DEVNET_PROGRAM_ID } from '@raydium-io/raydium-sdk-v2'

// Check if a program ID is a valid CPMM program
export function isValidCpmm(programId: string): boolean {
  return programId === DEVNET_PROGRAM_ID.CREATE_CPMM_POOL_PROGRAM.toString();
}

// Function to format token amounts with proper decimals
export function formatTokenAmount(amount: string, decimals: number): string {
  const amountBN = BigInt(amount);
  const divisor = BigInt(10) ** BigInt(decimals);
  const wholePart = amountBN / divisor;
  const fractionalPart = amountBN % divisor;
  
  let formatted = wholePart.toString();
  
  if (fractionalPart > 0) {
    let fractionalStr = fractionalPart.toString().padStart(decimals, '0');
    // Trim trailing zeros
    fractionalStr = fractionalStr.replace(/0+$/, '');
    if (fractionalStr.length > 0) {
      formatted += `.${fractionalStr}`;
    }
  }
  
  return formatted;
}

// Helper to print transaction simulation info
export function printSimulateInfo() {
  console.log("\n⚠️ IMPORTANT: Transaction will be simulated before sending");
  console.log("If simulation fails, the transaction will not be sent\n");
}