import { web3, BN } from '@coral-xyz/anchor';
import { PublicKey, SystemProgram, LAMPORTS_PER_SOL, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { program, wallet, PROGRAM_ID, connection } from './connection';

async function sellTokens(
  tokenMint: PublicKey,
  amount: number,
  minReceive: number = 0
) {
  try {
    console.log('Starting sell process...');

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

    console.log('Sending sell transaction...');
    const txHash = await program.rpc.swap(
      new BN(amount),
      1, // 1 for sell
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
    console.log('✅ Sell successful:', txHash);
    return txHash;
  } catch (error) {
    console.error('❌ Error selling tokens:', error);
    throw error;
  }
}

// Only run if called directly
if (require.main === module) {
  // Get tokenMint and token amount from command line arguments
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('❌ Please provide both token mint address and token amount as arguments');
    console.error('Usage: ts-node sell.ts <tokenMint> <tokenAmount>');
    process.exit(1);
  }

  const tokenMint = new PublicKey(args[0]);
  const tokenAmount = parseFloat(args[1]);

  if (isNaN(tokenAmount) || tokenAmount <= 0) {
    console.error('❌ Invalid token amount. Please provide a positive number');
    process.exit(1);
  }

  console.log('Token Mint:', tokenMint.toBase58());
  console.log('Token Amount:', tokenAmount);
  sellTokens(tokenMint, tokenAmount * 1000000).catch(console.error); // Convert to smallest unit
}

export { sellTokens };