import { CpmmKeys, CpmmRpcData, CurveCalculator } from '@raydium-io/raydium-sdk-v2'
import { initSdk } from './config'
import BN from 'bn.js'
import { PublicKey } from '@solana/web3.js'
import { NATIVE_MINT } from '@solana/spl-token'

export const swap = async (
  poolId: string, 
  inputAmount: BN, 
  inputMint = NATIVE_MINT.toBase58(), // Default to SOL
  slippage = 0.01 // 1% slippage tolerance
) => {
  try {
    const raydium = await initSdk()
    console.log(`Fetching pool info for pool ID: ${poolId}`)
    
    // For devnet, we must use RPC method as API doesn't support devnet
    const data = await raydium.cpmm.getPoolInfoFromRpc(poolId)
    const poolInfo = data.poolInfo
    const poolKeys = data.poolKeys
    const rpcData = data.rpcData

    // Verify the input token is part of the pool
    if (inputMint !== poolInfo.mintA.address && inputMint !== poolInfo.mintB.address) {
      throw new Error(`Input mint ${inputMint} does not match pool tokens: ${poolInfo.mintA.address} or ${poolInfo.mintB.address}`)
    }

    const baseIn = inputMint === poolInfo.mintA.address
    const inputToken = baseIn ? poolInfo.mintA : poolInfo.mintB
    const outputToken = baseIn ? poolInfo.mintB : poolInfo.mintA
    
    console.log(`Swapping ${inputAmount.toString()} ${inputToken.symbol} for ${outputToken.symbol}`)

    // Calculate swap amounts
    const swapResult = CurveCalculator.swap(
      inputAmount,
      baseIn ? rpcData.baseReserve : rpcData.quoteReserve,
      baseIn ? rpcData.quoteReserve : rpcData.baseReserve,
      rpcData.configInfo!.tradeFeeRate
    )

    console.log("Swap details:", {
      inputToken: inputToken.symbol,
      outputToken: outputToken.symbol,
      inputAmount: inputAmount.toString(),
      expectedOutput: swapResult.destinationAmountSwapped.toString(),
      fee: swapResult.tradeFee.toString(),
      slippage: `${slippage * 100}%`
    })

    // Execute the swap
    const { execute } = await raydium.cpmm.swap({
      poolInfo,
      poolKeys,
      inputAmount,
      swapResult,
      slippage,
      baseIn,
      // Add compute budget for devnet transactions which may require more compute
      computeBudgetConfig: {
        units: 600000,
        microLamports: 1000,
      },
    })

    console.log("Executing swap transaction...")
    
    // Execute and wait for confirmation
    const { txId } = await execute({ sendAndConfirm: true })
    console.log(`Swap completed successfully!`)
    console.log(`Transaction ID: https://explorer.solana.com/tx/${txId}?cluster=devnet`)
    
    return { 
      success: true,
      txId, 
      inputToken: inputToken.symbol, 
      outputToken: outputToken.symbol,
      inputAmount: inputAmount.toString(),
      outputAmount: swapResult.destinationAmountSwapped.toString(),
    }
  } catch (error) {
    console.error("Error during swap:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}