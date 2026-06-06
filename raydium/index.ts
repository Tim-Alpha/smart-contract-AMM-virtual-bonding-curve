// src/index.ts

import { swap } from './swap'
import BN from 'bn.js'
import { NATIVE_MINT } from '@solana/spl-token'
import { LAMPORTS_PER_SOL } from '@solana/web3.js'

async function main() {
  // Replace these values with your actual pool ID and token details
  const poolId = "21Kh1FESRDJo4r9jTPVFJu1F7sYFFuLiuC89p4enBxP1" // Replace with your pool ID from migration
  const inputAmount = new BN(0.001 * LAMPORTS_PER_SOL)  // Amount in lamports (0.001 SOL)
  const inputMint = "Apd9XJt2eGV34cajN7253Ux36jxhAHWsq8aaecsRM5AZ" // Using SOL as input token
  
  console.log(`Starting swap process with pool: ${poolId}`)
  
  try {
    const result = await swap(poolId, inputAmount)
    
    if (result.success) {
      console.log(`
      ✅ Swap Successful!
      Transaction: ${result.txId}
      Swapped: ${result.inputAmount} ${result.inputToken} for ${result.outputAmount} ${result.outputToken}
      `)
    } else {
      console.error(`❌ Swap Failed: ${result.error}`)
    }
  } catch (error) {
    console.error("Unhandled error during swap:", error)
  }
}

main().catch(console.error)