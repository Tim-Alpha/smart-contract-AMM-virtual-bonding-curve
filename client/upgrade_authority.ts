// Add the polyfill for fetch if running on Node < 18
import fetch from 'node-fetch';
// @ts-ignore
globalThis.fetch = fetch;

import { PublicKey } from '@solana/web3.js';
import { program, wallet, PROGRAM_ID, connection, authority } from "./connection";


async function configurePump() {
  try {
    console.log("Starting configure process...");
    
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("global-config")],
      PROGRAM_ID
    );
    
    console.log("Sending configure transaction...");

    // Directly call the RPC method
    const txHash = await program.methods
      .upgradeAuthority()
      .accounts({
        currentAuthority: authority.publicKey,
        newAuthority: wallet.publicKey
      })
      .signers([authority.payer])
      .rpc();

    console.log("Waiting for transaction confirmation...");
    console.log(await connection.confirmTransaction(txHash))
    
  } catch (error) {
    console.error("❌ Error configuring pump:", error);
  }
}

configurePump()