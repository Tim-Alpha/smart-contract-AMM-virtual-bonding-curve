import { web3, BN } from '@coral-xyz/anchor';
import {
  PublicKey,
  SystemProgram,
  LAMPORTS_PER_SOL,
  SYSVAR_RENT_PUBKEY,
} from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
} from '@solana/spl-token';
import { program, wallet, PROGRAM_ID, connection, provider } from './connection';

async function buyTokens(
  tokenMint: PublicKey,
  amount: number,
  minReceive: number = 0
) {
  try {
    console.log('Starting buy process...');

    // 1. Get Global Config PDA
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from('global-config')],
      PROGRAM_ID
    );

    // Fetch the config account to get fee recipient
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


    console.log('Sending buy transaction...');
    const txHash = await program.rpc.swap(
      new BN(amount),
      0, // 0 for buy
      new BN(minReceive),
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
    console.log('✅ Buy successful:', txHash);
    return txHash;
  } catch (error) {
    console.error('❌ Error buying tokens:', error);
    throw error;
  }
}
// Get tokenMint and SOL amount from command line arguments
const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('❌ Please provide both token mint address and SOL amount as arguments');
  console.error('Usage: ts-node buy.ts <tokenMint> <solAmount>');
  process.exit(1);
}

const tokenMint = new PublicKey(args[0]);
const solAmount = parseFloat(args[1]);

if (isNaN(solAmount) || solAmount <= 0) {
  console.error('❌ Invalid SOL amount. Please provide a positive number');
  process.exit(1);
}

console.log('Token Mint:', tokenMint.toBase58());
console.log('SOL Amount:', solAmount);
buyTokens(tokenMint, solAmount * LAMPORTS_PER_SOL).catch(console.error);