import { PublicKey } from '@solana/web3.js';
import { program, authority, PROGRAM_ID, connection } from "./connection";

/**
 * Toggle the pause status of the program
 * When paused, no operational functions (launch, swap, etc.) can be executed
 * Only the program authority can toggle the pause status
 */
async function togglePause() {
  try {
    console.log("Starting pause toggle process...");
    
    // Find the config PDA using the seed (same as in the Rust code)
    const [configPda, bump] = PublicKey.findProgramAddressSync(
      [Buffer.from("global-config")], // This is your seed
      PROGRAM_ID
    );
    
    console.log("Config PDA:", configPda.toString());
    console.log("Using authority:", authority.publicKey.toString());

    // Get current config state to display current pause status
    try {
      const configAccount = await program.account.config.fetch(configPda);
      console.log("Current pause status:", configAccount.paused ? "PAUSED" : "RUNNING");
      console.log(`Will toggle to: ${!configAccount.paused ? "PAUSED" : "RUNNING"}`);
    } catch (error) {
      console.warn("Could not fetch current config state:", error);
    }

    console.log("Sending toggle pause transaction...");

    // Call the toggle_pause instruction
    const txHash = await program.methods
      .togglePause()
      .accounts({
        admin: authority.publicKey,        // Authority public key
      })
      .signers([authority.payer])
      .rpc();

    console.log("Transaction sent! Hash:", txHash);
    console.log("Waiting for transaction confirmation...");
    
    const confirmation = await connection.confirmTransaction(txHash);
    console.log("Transaction confirmed:", confirmation);
    
    // Fetch the updated state to confirm the change
    try {
      const updatedConfig = await program.account.config.fetch(configPda);
      console.log("New pause status:", updatedConfig.paused ? "PAUSED" : "RUNNING");
    } catch (error) {
      console.warn("Could not fetch updated config state:", error);
    }
    
  } catch (error) {
    console.error("❌ Error toggling pause status:", error);
    // Show more detailed error if available
    if (error instanceof Error) {
      console.error("Error details:", error.message);
    }
  }
}

// Execute the function
togglePause();
