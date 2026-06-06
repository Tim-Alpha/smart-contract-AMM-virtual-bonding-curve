// Add the polyfill for fetch if running on Node < 18
// import fetch from 'node-fetch';
// @ts-ignore
globalThis.fetch = fetch;

import { PublicKey } from '@solana/web3.js';
import { program, PROGRAM_ID, connection } from "./connection";

/**
 * Get the global configurations of the program
 * This is a read-only operation that doesn't require any signing
 */
async function getGlobalConfigs() {
  try {
    console.log("Fetching global configurations...");
    
    // Find the config PDA
    const [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("global-config")],
      PROGRAM_ID
    );
    
    console.log("Config PDA:", configPda.toString());

    // Get current config state
    try {
      const configAccount = await program.account.config.fetch(configPda);
      
      console.log("\n==== GLOBAL CONFIGURATIONS ====");
      console.log(`Authority: ${configAccount.authority.toString()}`);
      console.log(`Treasury: ${configAccount.treasury.toString()}`);
      console.log(`Paused: ${configAccount.paused ? "Yes" : "No"}`);
      
      
      // Display token distributions
      console.log(`\nVirtual SOL Reserve: ${configAccount.virtualSolReserve.toString()}`);
      console.log(`Virtual Token Reserve: ${configAccount.virtualTokenReserve.toString()}`);
      console.log(`Token Decimals: ${configAccount.tokenDecimals}`);
      
      // Display fees (in basis points)
      console.log(`\nBuy Fee BPS: ${configAccount.buyFeeBps} (${(Number(configAccount.buyFeeBps) / 100).toString()}%)`);
      console.log(`Sell Fee BPS: ${configAccount.sellFeeBps} (${(Number(configAccount.sellFeeBps) / 100).toString()}%)`);
      console.log(`Project Fee BPS: ${configAccount.projectFeeBps} (${(Number(configAccount.projectFeeBps) / 100).toString()}%)`);
      // console.log(`Migration Fee Percent: ${configAccount.migrationFeePercent}%`);
      console.log("===============================\n");
      
      return configAccount;
    } catch (error) {
      console.error("Could not fetch config state:", error);
      throw error;
    }
    
  } catch (error) {
    console.error("❌ Error fetching global configurations:", error);
    // Show more detailed error if available
    if (error instanceof Error) {
      console.error("Error details:", error.message);
    }
    throw error;
  }
}

// Execute the function
getGlobalConfigs()
  .then(config => {
    // This allows the function to be imported and used in other scripts
    process.exitCode = 0;
  })
  .catch(() => {
    process.exitCode = 1;
  });

// Export for use in other scripts
export { getGlobalConfigs }; 