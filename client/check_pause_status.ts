// Add the polyfill for fetch if running on Node < 18
import fetch from 'node-fetch';
// @ts-ignore
globalThis.fetch = fetch;

import { PublicKey } from '@solana/web3.js';
import { program, PROGRAM_ID } from "./connection";

/**
 * Check the current pause status of the program
 * This is a read-only operation that doesn't require any signing
 */
async function checkPauseStatus() {
  try {
    console.log("Checking program pause status...");
    
    // Find the config PDA
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("global-config")],
      PROGRAM_ID
    );
    
    console.log("Config PDA:", configPda.toString());

    // Get current config state
    try {
      const configAccount = await program.account.config.fetch(configPda);
      
      console.log("\n==== PROGRAM STATUS ====");
      console.log(`Pause Status: ${configAccount.paused ? "🔴 PAUSED" : "🟢 RUNNING"}`);
      console.log(`Authority: ${configAccount.authority.toString()}`);
      console.log(`Treasury: ${configAccount.treasury.toString()}`);
      console.log("========================\n");
      
      return configAccount.paused;
    } catch (error) {
      console.error("Could not fetch config state:", error);
      throw error;
    }
    
  } catch (error) {
    console.error("❌ Error checking pause status:", error);
    // Show more detailed error if available
    if (error instanceof Error) {
      console.error("Error details:", error.message);
    }
    throw error;
  }
}

// Execute the function
checkPauseStatus()
  .then(paused => {
    // This allows the function to be imported and used in other scripts
    process.exitCode = 0;
  })
  .catch(() => {
    process.exitCode = 1;
  });

// Export for use in other scripts
export { checkPauseStatus }; 