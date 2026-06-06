import { web3, BN } from '@coral-xyz/anchor';
import { PublicKey, SystemProgram, LAMPORTS_PER_SOL, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
} from '@solana/spl-token';
import { program, wallet, PROGRAM_ID, connection, provider } from './connection';

async function buyExactTokens(
  tokenMint: PublicKey,
  desiredTokenOut: number,
  slippageBps: number
) {
  try {
    console.log('Starting buy (exact tokens) process...');

    // 1. Get Global Config PDA
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from('global-config')],
      PROGRAM_ID
    );

    // Fetch the config account to get fee recipient and decimals
    const configAccount = await (program.account as any).config.fetch(
      configPda
    );

    // 2. Get Bonding Curve PDA
    const [bondingCurve] = PublicKey.findProgramAddressSync(
      [Buffer.from('bonding-curve'), tokenMint.toBuffer()],
      PROGRAM_ID
    );
    const bondingCurveAccount = await (
      program.account as any
    ).bondingCurve.fetch(bondingCurve);

    // 3. Get ATAs
    const curveTokenVault = getAssociatedTokenAddressSync(
      tokenMint,
      bondingCurve,
      true
    );

    const userTokenAccount = getAssociatedTokenAddressSync(
      tokenMint,
      wallet.publicKey
    );

    // 3b. Ensure user's ATA exists (create if missing)
    const ataInfo = await connection.getAccountInfo(userTokenAccount);
    if (!ataInfo) {
      console.log('Creating user ATA...');
      const createAtaIx = createAssociatedTokenAccountInstruction(
        wallet.publicKey,            // payer
        userTokenAccount,            // ata address
        wallet.publicKey,            // owner
        tokenMint,                   // mint
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      );
      const ataTx = new web3.Transaction().add(createAtaIx);
      await provider.sendAndConfirm(ataTx, []);
      console.log('✅ ATA created:', userTokenAccount.toBase58());
    }

    // Scale desired token amount using on-chain configured decimals (fallback to 6)
    const tokenDecimals: number = Number(configAccount.tokenDecimals ?? 6);
    const desiredOutSmallest = BigInt(Math.floor(desiredTokenOut * 10 ** tokenDecimals));

    // Compute required net SOL using on-chain virtual reserves: net = (Vs * d) / (Vt - d)
    const vt = BigInt(bondingCurveAccount.virtualTokenReserves.toString());
    const vs = BigInt(bondingCurveAccount.virtualSolReserves.toString());
    if (desiredOutSmallest >= vt) {
      throw new Error('Desired tokens exceed virtual token reserves');
    }
    const num = vs * desiredOutSmallest;
    const den = vt - desiredOutSmallest;
    const netSolRequired = (num + (den - 1n)) / den; // ceil division

    // Apply slippage bps to get max gross SOL user is willing to spend
    const effectiveMaxSol = (netSolRequired * BigInt(10000 + slippageBps)) / 10000n;

    console.log('Sending buy transaction (exact tokens)...');
    const txHash = await program.rpc.swap(
      new BN(effectiveMaxSol.toString()),
      2, // 2 for buy exact tokens
      new BN(desiredOutSmallest.toString()),
      {
        accounts: {
          user: wallet.publicKey,
          bondingCurve: bondingCurve,
          globalConfig: configPda,
          feeRecipient: configAccount.treasury,
          creator: bondingCurveAccount.creator,
          userTokenAccount: userTokenAccount,
          curveTokenVault: curveTokenVault,
          tokenMint: tokenMint,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        },
      }
    );

    await connection.confirmTransaction(txHash);
    console.log('✅ Buy (exact tokens) successful:', txHash);
    return txHash;
  } catch (error) {
    console.error('❌ Error buying exact tokens:', error);
    throw error;
  }
}

// Only run if called directly
if (require.main === module) {
  // Args: <tokenMint> <tokenOut> <slippageBps>
  const args = process.argv.slice(2);
  if (args.length < 3) {
    console.error('❌ Provide token mint, token amount out, and slippage in bps');
    console.error('Usage: ts-node buyExactToken.ts <tokenMint> <tokenOut> <slippageBps>');
    process.exit(1);
  }

  const tokenMint = new PublicKey(args[0]);
  const tokenOut = parseFloat(args[1]);
  const slippageBps = parseInt(args[2], 10);

  if (!isFinite(tokenOut) || tokenOut <= 0) {
    console.error('❌ Invalid tokenOut. Provide a positive number');
    process.exit(1);
  }
  if (!Number.isInteger(slippageBps) || slippageBps < 0) {
    console.error('❌ Invalid slippageBps. Provide a non-negative integer');
    process.exit(1);
  }

  console.log('Token Mint:', tokenMint.toBase58());
  console.log('Desired Token Out:', tokenOut);
  console.log('Slippage (bps):', slippageBps);

  buyExactTokens(tokenMint, tokenOut, slippageBps).catch(console.error);
}

export { buyExactTokens };


