import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { program, PROGRAM_ID } from './connection';

async function getTokenPrice(tokenMint: PublicKey, desiredTokenOut?: number) {
  // 1. PDAs
  const [configPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('global-config')],
    PROGRAM_ID
  );
  const [bondingCurve] = PublicKey.findProgramAddressSync(
    [Buffer.from('bonding-curve'), tokenMint.toBuffer()],
    PROGRAM_ID
  );

  // 2. Fetch on-chain accounts
  const configAccount = await (program.account as any).config.fetch(configPda);
  const curve = await (program.account as any).bondingCurve.fetch(bondingCurve);

  const tokenDecimals: number = Number(configAccount.tokenDecimals ?? 6);
  const feeTotalBps: number = Number(configAccount.projectFeeBps ?? 0) + Number(curve.creatorFeeBps ?? 0);

  // 3. Marginal price from virtual reserves (constant product):
  //    price per base unit ≈ Vsol / Vtokens (lamports per smallest unit)
  const vt = BigInt(String(curve.virtualTokenReserves));
  const vs = BigInt(String(curve.virtualSolReserves));
  if (vt === 0n) {
    throw new Error('Virtual token reserves are zero');
  }

  // price for one whole token (with decimals) in lamports
  const scale = BigInt(10 ** tokenDecimals);
  const pricePerTokenLamports = Number((vs * scale) / vt);
  const midPriceSol = pricePerTokenLamports / LAMPORTS_PER_SOL; // SOL per whole token (no fees)

  const buyPriceSol = midPriceSol * (1 + feeTotalBps / 10000);
  const sellPriceSol = midPriceSol * (1 - feeTotalBps / 10000);

  console.log('Mint:', tokenMint.toBase58());
  console.log('Decimals:', tokenDecimals);
  console.log('Virtual Reserves (vs, vt):', String(vs), String(vt));
  console.log('Mid Price (SOL per token):', midPriceSol);
  console.log('Buy Price (incl. fees):', buyPriceSol);
  console.log('Sell Price (after fees):', sellPriceSol);

  // 4. Optional quote for desired token output
  if (desiredTokenOut && desiredTokenOut > 0) {
    const dBase = BigInt(Math.floor(desiredTokenOut * 10 ** tokenDecimals));
    if (dBase >= vt) {
      throw new Error('Desired token amount too large relative to virtual reserves');
    }
    // net SOL required: (Vs * d) / (Vt - d)
    const netNum = vs * dBase;
    const netDen = vt - dBase;
    const netLamports = Number((netNum + (netDen - 1n)) / netDen); // ceil division
    const grossLamports = Math.floor(netLamports * (1 + feeTotalBps / 10000));
    console.log(`Quote to buy ${desiredTokenOut} tokens:`);
    console.log('  Net SOL (lamports):', netLamports, `(${netLamports / LAMPORTS_PER_SOL} SOL)`);
    console.log('  Gross SOL (lamports, incl. fees):', grossLamports, `(${grossLamports / LAMPORTS_PER_SOL} SOL)`);
  }
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error('Usage: ts-node client/getTokenPrice.ts <tokenMint> [tokenOut]');
    process.exit(1);
  }
  const mint = new PublicKey(args[0]);
  const tokenOut = args[1] ? parseFloat(args[1]) : undefined;
  getTokenPrice(mint, tokenOut).catch(console.error);
}

export { getTokenPrice };


