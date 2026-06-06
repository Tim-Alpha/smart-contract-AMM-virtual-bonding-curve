import { Connection, PublicKey, ConnectionConfig } from "@solana/web3.js";
import { Program, AnchorProvider, Wallet , web3 } from "@coral-xyz/anchor";
import * as fs from "fs";
import * as dotenv from "dotenv"; // Add this for environment variables
import type { Bump } from '../target/types/bump';

// Load environment variables from .env file
dotenv.config();

// Load IDL dynamically to avoid path issues
const idlFile = fs.readFileSync("./target/idl/bump.json", "utf-8");
const IDL = JSON.parse(idlFile);

// Environment variables with fallbacks
const PROGRAM_ID = new PublicKey("GN8161XTBbmEdxPZsqi2aFJekNk5QnRiPCLr4iUYk2PS");
const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8899";
const wsEndpoint = process.env.WS_ENDPOINT || "ws://127.0.0.1:8900";

// Load fee receiver keypair from file
const loadFeeReceiverKeypair = (): web3.Keypair => {
  try {
    const feeReceiverPath = process.env.FEE_RECEIVER_PATH || "./fee_recipient.json";
    const secret = JSON.parse(fs.readFileSync(feeReceiverPath, "utf-8"));
    return web3.Keypair.fromSecretKey(new Uint8Array(secret));
  } catch (error) {
    console.error("Failed to load fee receiver keypair:", error);
    throw error;
  }
};

// Load fee receiver keypair from file
const loadUserKeypair = (): web3.Keypair => {
  try {
    const feeReceiverPath = process.env.LAUNCH_USER_PATH || "./user.json";
    const secret = JSON.parse(fs.readFileSync(feeReceiverPath, "utf-8"));
    return web3.Keypair.fromSecretKey(new Uint8Array(secret));
  } catch (error) {
    console.error("Failed to load fee receiver keypair:", error);
    throw error;
  }
};

// Load wallet keypair from file
const loadKeypair = (): web3.Keypair => {
  try {
    // First try to load from env variable
    if (process.env.KEYPAIR_PATH) {
      const secret = JSON.parse(fs.readFileSync(process.env.KEYPAIR_PATH, "utf-8"));
      return web3.Keypair.fromSecretKey(new Uint8Array(secret));
    }
    
    // Fallback to default local path
    const homeDir = require('os').homedir();
    // const secret = JSON.parse(fs.readFileSync(`${homeDir}/.config/solana/id.json`, "utf-8"));
    const secret = JSON.parse(fs.readFileSync("./id.json", "utf-8"));
    return web3.Keypair.fromSecretKey(new Uint8Array(secret));
  } catch (error) {
    console.error("Failed to load keypair:", error);
    throw error;
  }
};

// Load wallet keypair from file
const loadAuthorityWallet = (): web3.Keypair => {
  try {
    // First try to load from env variable
    if (process.env.AUTHORITY_PATH) {
      const secret = JSON.parse(fs.readFileSync(process.env.AUTHORITY_PATH, "utf-8"));
      return web3.Keypair.fromSecretKey(new Uint8Array(secret));
    }
    
    // Fallback to default local path
    const homeDir = require('os').homedir();
    // const secret = JSON.parse(fs.readFileSync(`${homeDir}/.config/solana/id.json`, "utf-8"));
    const secret = JSON.parse(fs.readFileSync("./authority.json", "utf-8"));
    return web3.Keypair.fromSecretKey(new Uint8Array(secret));
  } catch (error) {
    console.error("Failed to load keypair:", error);
    throw error;
  }
};

const connectionConfig: ConnectionConfig = {
  wsEndpoint: wsEndpoint,
  commitment: 'confirmed',
  disableRetryOnRateLimit: false,
  httpHeaders: {
      'accept': '*/*',
      'accept-language': 'en-US,en;q=0.9,hi;q=0.8',
      'cache-control': 'no-cache',
      'Content-Type': 'application/json',
      'origin': 'https://pump.fun'
  },
  confirmTransactionInitialTimeout: 60000, // 60 seconds
};
// Setup connection and provider
const connection = new web3.Connection(RPC_URL, "confirmed");
const connection2 = new Connection(RPC_URL, "confirmed");
const wallet = new Wallet(loadKeypair()) as Wallet;
const userWallet = new Wallet(loadUserKeypair()) as Wallet;
const authority = new Wallet(loadAuthorityWallet()) as Wallet;
const feeRecipient = new Wallet(loadFeeReceiverKeypair()) as Wallet;
const provider = new AnchorProvider(connection, wallet, {
  commitment: "confirmed",
  preflightCommitment: "confirmed",
});

// Initialize program
const program = new Program<Bump>(IDL, provider);

// Load fee receiver keypair and get public key
// const feeReceiverKeypair = loadFeeReceiverKeypair();
// const feeReceiverPublicKey = feeReceiverKeypair.publicKey;
// // Load fee receiver keypair and get public key
// const migrationAuthorityKeypair = loadMigrationAuthorityKeypair();
// const migrationAuthorityPublicKey = migrationAuthorityKeypair.publicKey;



// Add this to print all liquidity pool accounts
const printLiquidityPools = async () => {
  try {
    // Log available accounts first to see the correct name
    console.log("Available accounts:", Object.keys(program.account));
    
    // Then use the correct account name from your IDL
    const liquidityPools = await (program as any).account.liquidityPool.all();  // or whatever the actual name is
    console.log("Liquidity Pools:", JSON.stringify(liquidityPools, null, 2));
  } catch (error) {
    console.error("Error fetching liquidity pools:", error);
  }
};

// Call the function
// printBondingCurves();
// console.log(program.methods);

export { program, connection, wallet, provider, PROGRAM_ID, connection2, authority, feeRecipient, userWallet }; 