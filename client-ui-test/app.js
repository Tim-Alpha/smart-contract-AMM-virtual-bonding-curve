(() => {
  const { Connection, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } = solanaWeb3;

  // Program constants
  const PROGRAM_ID = new PublicKey('GN8161XTBbmEdxPZsqi2aFJekNk5QnRiPCLr4iUYk2PS');
  const SEED_CONFIG = 'global-config';
  const SEED_CURVE = 'bonding-curve';

  let connection = null;
  let wallet = null;
  const textEncoder = new TextEncoder();

  const $ = (id) => document.getElementById(id);
  const log = (msg) => { const el = $('logs'); if (el) el.textContent += `${msg}\n`; };
  const setStatus = (msg) => { const el = $('status'); if (el) el.textContent = msg; };

  const derivePdas = (mintPk) => {
    const [config] = PublicKey.findProgramAddressSync([textEncoder.encode(SEED_CONFIG)], PROGRAM_ID);
    const [curve] = PublicKey.findProgramAddressSync([textEncoder.encode(SEED_CURVE), mintPk.toBytes()], PROGRAM_ID);
    return { config, curve };
  };

  const loadAccounts = async (mintPk) => {
    const { config, curve } = derivePdas(mintPk);
    const cfgInfo = await connection.getAccountInfo(config);
    const curveInfo = await connection.getAccountInfo(curve);
    if (!cfgInfo || !curveInfo) throw new Error('Missing accounts on-chain');

    // Minimal decoding using DataView (little-endian)
    const readU64 = (dv, o) => dv.getBigUint64(o, true);
    const readU16 = (dv, o) => dv.getUint16(o, true);
    const readPubkey = (arr, o) => new PublicKey(arr.slice(o, o + 32));

    // Config layout (see target/types/bump.ts):
    // pubkey authority(32) + pubkey treasury(32) + bool paused(1) + u64 virtualSolReserve(8)
    // + u64 virtualTokenReserve(8) + u8 tokenDecimals(1) + u16 buyFeeBps + u16 sellFeeBps + u16 projectFeeBps + u8 bump + padding[7]
    const c = cfgInfo.data;
    const cDv = new DataView(c.buffer, c.byteOffset, c.byteLength);
    const configAccount = {
      authority: readPubkey(c, 8),
      treasury: readPubkey(c, 8 + 32),
      paused: Boolean(c[8 + 32 + 32]),
      virtualSolReserve: readU64(cDv, 8 + 32 + 32 + 1),
      virtualTokenReserve: readU64(cDv, 8 + 32 + 32 + 1 + 8),
      tokenDecimals: c[8 + 32 + 32 + 1 + 8 + 8],
      buyFeeBps: readU16(cDv, 8 + 32 + 32 + 1 + 8 + 8 + 1),
      sellFeeBps: readU16(cDv, 8 + 32 + 32 + 1 + 8 + 8 + 1 + 2),
      projectFeeBps: readU16(cDv, 8 + 32 + 32 + 1 + 8 + 8 + 1 + 2 + 2),
    };

    // BondingCurve layout (see target/types/bump.ts) with account discriminator offset 8
    const d = curveInfo.data;
    const dDv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const curveAccount = {
      mint: readPubkey(d, 8),
      totalSupply: readU64(dDv, 8 + 32),
      targetTokens: readU64(dDv, 8 + 32 + 8),
      virtualSolReserves: readU64(dDv, 8 + 32 + 8 + 8),
      virtualTokenReserves: readU64(dDv, 8 + 32 + 8 + 8 + 8),
      creatorFeeBps: readU16(dDv, 8 + 32 + 8 + 8 + 8 + 8),
      creator: readPubkey(d, 8 + 32 + 8 + 8 + 8 + 8 + 2),
      realTokenReserves: readU64(dDv, 8 + 32 + 8 + 8 + 8 + 8 + 2 + 32),
      realSolReserves: readU64(dDv, 8 + 32 + 8 + 8 + 8 + 8 + 2 + 32 + 8),
      bump: d[8 + 32 + 8 + 8 + 8 + 8 + 2 + 32 + 8 + 8],
    };

    return { configAccount, curveAccount };
  };

  const formatInfo = (cfg, curve) => {
    const vt = BigInt(curve.virtualTokenReserves);
    const vs = BigInt(curve.virtualSolReserves);
    const decimals = Number(cfg.tokenDecimals ?? 6);
    const scale = BigInt(10 ** decimals);
    const priceLamports = Number((vs * scale) / vt);
    const mid = priceLamports / LAMPORTS_PER_SOL;
    const feeBps = Number(cfg.projectFeeBps ?? 0) + Number(curve.creatorFeeBps ?? 0);
    const buy = mid * (1 + feeBps / 10000);
    const sell = mid * (1 - feeBps / 10000);
    return `Decimals: ${decimals}\nVReserves: vs=${vs} vt=${vt}\nMid: ${mid} SOL/token\nBuy: ${buy} SOL/token\nSell: ${sell} SOL/token`;
  };

  const getQuote = (cfg, curve, tokenOut) => {
    const decimals = Number(cfg.tokenDecimals ?? 6);
    const d = BigInt(Math.floor(tokenOut * 10 ** decimals));
    const vt = BigInt(curve.virtualTokenReserves);
    const vs = BigInt(curve.virtualSolReserves);
    if (d >= vt) throw new Error('desired tokens too large');
    const net = (vs * d + (vt - d - 1n)) / (vt - d); // ceil
    const feeBps = BigInt(Number(cfg.projectFeeBps ?? 0) + Number(curve.creatorFeeBps ?? 0));
    const gross = (net * (10000n + feeBps)) / 10000n;
    return { net, gross };
  };

  const buildSwapIx = async ({ mintPk, userPk, amount, direction, minOut, cfg, curvePk, curveData, configPk }) => {
    // Accounts as expected by program (see IDL)
    const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
    const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
    const SYSVAR_RENT_PUBKEY = new PublicKey('SysvarRent111111111111111111111111111111111');

    // Minimal ATA derivation (same as spl-token):
    // findProgramAddressSync([owner, TOKEN_PROGRAM_ID, mint], ASSOCIATED_TOKEN_PROGRAM_ID)
    const getAta = (mint, owner, ownerOffCurve) => {
      if (!ownerOffCurve && !PublicKey.isOnCurve(owner)) {
        // if off curve not allowed, this will still derive; spl-token would throw, we mimic permissive behavior
      }
      const [addr] = PublicKey.findProgramAddressSync(
        [owner.toBytes(), TOKEN_PROGRAM_ID.toBytes(), mint.toBytes()],
        ASSOCIATED_TOKEN_PROGRAM_ID
      );
      return addr;
    };

    const userAta = getAta(mintPk, userPk, false);
    const curveVault = getAta(mintPk, curvePk, true);

    // Discriminator for swap: from target/types/bump.ts (8 bytes)
    const discriminator = Uint8Array.from([248, 198, 158, 145, 225, 117, 135, 200]);

    const data = new Uint8Array(8 + 8 + 1 + 8);
    data.set(discriminator, 0);
    // amount u64 LE
    new DataView(data.buffer).setBigUint64(8, BigInt(amount), true);
    // direction u8
    data[16] = direction;
    // minOut u64 LE
    new DataView(data.buffer).setBigUint64(17, BigInt(minOut), true);

    const keys = [
      { pubkey: userPk, isSigner: true, isWritable: true },
      { pubkey: curvePk, isSigner: false, isWritable: true },
      { pubkey: configPk, isSigner: false, isWritable: false },
      { pubkey: cfg.treasury, isSigner: false, isWritable: true },
      { pubkey: curveData.creator, isSigner: false, isWritable: true },
      { pubkey: userAta, isSigner: false, isWritable: true },
      { pubkey: curveVault, isSigner: false, isWritable: true },
      { pubkey: mintPk, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: ASSOCIATED_TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ];

    return new solanaWeb3.TransactionInstruction({ programId: PROGRAM_ID, keys, data });
  };

  const sendTx = async (ixs) => {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('finalized');
    const tx = new Transaction({ recentBlockhash: blockhash, feePayer: wallet.publicKey });
    ixs.forEach((ix) => tx.add(ix));
    const signed = await wallet.signTransaction(tx);
    const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
    await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed');
    return sig;
  };

  // UI Handlers
  $('connectBtn').onclick = async () => {
    if (!window.solana || !window.solana.isPhantom) {
      alert('Phantom wallet not found.');
      return;
    }
    const res = await window.solana.connect();
    wallet = window.solana;
    $('walletAddr').textContent = res.publicKey.toBase58();
  };

  $('loadBtn').onclick = async () => {
    try {
      const rpc = $('rpcUrl').value || 'http://127.0.0.1:8899';
      const mintStr = $('mint').value.trim();
      if (!mintStr) throw new Error('Enter mint');
      connection = new Connection(rpc, 'confirmed');
      const mintPk = new PublicKey(mintStr);
      const { config, curve } = derivePdas(mintPk);
      setStatus('Loading...');
      const { configAccount, curveAccount } = await loadAccounts(mintPk);
      $('info').textContent = formatInfo(configAccount, curveAccount);
      setStatus(`Loaded.\nConfig: ${config.toBase58()}\nCurve: ${curve.toBase58()}`);
      $('price').textContent = '';
      $('logs').textContent = '';
      // cache
      window.__cfg = { pk: config, data: configAccount };
      window.__curve = { pk: curve, data: curveAccount };
      window.__mint = mintPk;
    } catch (e) {
      setStatus('Error: ' + (e.message || String(e)));
    }
  };

  $('priceBtn').onclick = async () => {
    try {
      if (!window.__cfg || !window.__curve) throw new Error('Load first');
      const out = parseFloat($('tokenOut').value || '0');
      const { data: cfg } = window.__cfg; const { data: curve } = window.__curve;
      const text = formatInfo(cfg, curve);
      let q = '';
      if (out > 0) {
        const quote = getQuote(cfg, curve, out);
        q = `\nQuote ${out} tokens:\n  Net: ${Number(quote.net)/LAMPORTS_PER_SOL} SOL\n  Gross: ${Number(quote.gross)/LAMPORTS_PER_SOL} SOL`;
      }
      $('price').textContent = text + q;
    } catch (e) {
      $('price').textContent = 'Error: ' + (e.message || String(e));
    }
  };

  $('buyBtn').onclick = async () => {
    try {
      if (!wallet) throw new Error('Connect wallet');
      if (!window.__cfg || !window.__curve || !window.__mint) throw new Error('Load first');
      const solIn = parseFloat($('solIn').value || '0');
      const minOut = 0; // simple market buy
      const amountLamports = Math.floor(solIn * LAMPORTS_PER_SOL);
      const ix = await buildSwapIx({
        mintPk: window.__mint,
        userPk: wallet.publicKey,
        amount: amountLamports,
        direction: 0,
        minOut,
        cfg: window.__cfg.data,
        curvePk: window.__curve.pk,
        curveData: window.__curve.data,
        configPk: window.__cfg.pk,
      });
      const sig = await sendTx([ix]);
      log('Buy tx: ' + sig);
    } catch (e) { log('Buy error: ' + (e.message || String(e))); }
  };

  $('buyExactBtn').onclick = async () => {
    try {
      if (!wallet) throw new Error('Connect wallet');
      if (!window.__cfg || !window.__curve || !window.__mint) throw new Error('Load first');
      const out = parseFloat($('buyExactOut').value || '0');
      const bps = parseInt($('actionSlippageBps').value || '0', 10);
      const { data: cfg } = window.__cfg; const { data: curve } = window.__curve;
      const quote = getQuote(cfg, curve, out);
      const maxSol = (quote.net * BigInt(10000 + (isFinite(bps) ? bps : 0))) / 10000n;
      // minOut = exact tokens out (scaled)
      const decimals = Number(cfg.tokenDecimals ?? 6);
      const minOut = Math.floor(out * 10 ** decimals);
      const ix = await buildSwapIx({
        mintPk: window.__mint,
        userPk: wallet.publicKey,
        amount: Number(maxSol),
        direction: 2,
        minOut,
        cfg,
        curvePk: window.__curve.pk,
        curveData: window.__curve.data,
        configPk: window.__cfg.pk,
      });
      const sig = await sendTx([ix]);
      log('Buy exact tx: ' + sig);
    } catch (e) { log('Buy exact error: ' + (e.message || String(e))); }
  };

  $('sellBtn').onclick = async () => {
    try {
      if (!wallet) throw new Error('Connect wallet');
      if (!window.__cfg || !window.__curve || !window.__mint) throw new Error('Load first');
      const sellIn = parseFloat($('sellIn').value || '0');
      const decimals = Number(window.__cfg.data.tokenDecimals ?? 6);
      const tokensIn = Math.floor(sellIn * 10 ** decimals);
      const minOut = 0; // simple market sell
      const ix = await buildSwapIx({
        mintPk: window.__mint,
        userPk: wallet.publicKey,
        amount: tokensIn,
        direction: 1,
        minOut,
        cfg: window.__cfg.data,
        curvePk: window.__curve.pk,
        curveData: window.__curve.data,
        configPk: window.__cfg.pk,
      });
      const sig = await sendTx([ix]);
      log('Sell tx: ' + sig);
    } catch (e) { log('Sell error: ' + (e.message || String(e))); }
  };
})();


