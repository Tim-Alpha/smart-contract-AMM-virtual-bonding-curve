// Add the polyfill for fetch if running on Node < 18
import fetch from 'node-fetch';
// @ts-ignore
globalThis.fetch = fetch;

import { BN, AnchorProvider, Program } from '@coral-xyz/anchor';
import { PublicKey } from '@solana/web3.js';
import { program, wallet, PROGRAM_ID, connection, authority, feeRecipient } from './connection';
import type { Bump } from '../target/types/bump';
import * as fs from "fs";

// Load IDL for creating authority program instance
const idlFile = fs.readFileSync("./target/idl/bump.json", "utf-8");
const IDL = JSON.parse(idlFile);

type ProgramConfig = {
  authority: PublicKey;
  treasury: PublicKey;
  paused: boolean;
  virtualSolReserve: BN;
  virtualTokenReserve: BN;
  tokenDecimals: number;
  buyFeeBps: number;
  sellFeeBps: number;
  projectFeeBps: number;
  bump: number;
  padding: number[];
};

async function configurePump() {
  try {
    console.log('Starting configure process...');

    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from('global-config')],
      PROGRAM_ID
    );

    // Config matches the actual Config struct from the contract
    // Reference: programs/pump/src/states/config.rs
    console.log('Preparing configuration parameters...');
    console.log('Authority Public Key:', authority.publicKey.toBase58());
    const config = {
      authority: authority.publicKey,
      treasury: feeRecipient.publicKey,
      paused: false,

      // Initial token distribution
      virtualSolReserve: new BN('1000000'), // 1 SOL in Lamports
      virtualTokenReserve: new BN('10000000000000000'), // 10B tokens with 6 decimals
      tokenDecimals: 6,

      // Platform fees (in basis points)
      buyFeeBps: 500, // 5% fee on buys
      sellFeeBps: 500, // 5% fee on sells
      projectFeeBps: 50, // 0.5% project fee
      bump: 0, // Will be set by the program
      padding: [0, 0, 0, 0, 0, 0, 0], // 7 bytes padding
    };

    console.log('Sending configure transaction...');

    // Create a program instance with authority as the provider
    const authorityProvider = new AnchorProvider(connection, authority, {
      commitment: "confirmed",
      preflightCommitment: "confirmed",
    });
    const authorityProgram = new Program<Bump>(IDL, authorityProvider);

    // Use authority program to make the call
    const txHash = await authorityProgram.methods
      .configure(config)
      .accounts({ admin: authority.publicKey })
      .rpc();

    console.log('Waiting for transaction confirmation...', txHash);
    console.log(await connection.confirmTransaction(txHash));
  } catch (error) {
    console.error('❌ Error configuring bump:', error);
  }
}

configurePump();