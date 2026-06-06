import { web3, BN } from "@coral-xyz/anchor";
import { 
  PublicKey, 
  SystemProgram, 
  Keypair,
  SYSVAR_RENT_PUBKEY 
} from '@solana/web3.js';
import { 
  TOKEN_PROGRAM_ID, 
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync 
} from "@solana/spl-token";
import { program, wallet, PROGRAM_ID, connection, userWallet } from "./connection";
import { AnchorProvider, Program } from '@coral-xyz/anchor';
import { Bump } from '../target/types/bump';
import * as fs from "fs";

const TOKEN_METADATA_PROGRAM_ID = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

async function launchPump() {
  try {
    console.log("Starting launch process...");

    // 1. Global Config PDA
    const [configPda, bumpConfig] = PublicKey.findProgramAddressSync(
      [Buffer.from("global-config")],
      PROGRAM_ID
    );

    // 2. Create new token mint
    const tokenMint = Keypair.generate();
    console.log("Token mint created:", tokenMint.publicKey.toString());

    // 3. Bonding Curve PDA
    const [bondingCurve, bumpCurve] = PublicKey.findProgramAddressSync(
      [Buffer.from("bonding-curve"), tokenMint.publicKey.toBuffer()],
      PROGRAM_ID
    );

    // 4. Curve Token Account (ATA)
    const curveTokenAccount = getAssociatedTokenAddressSync(
      tokenMint.publicKey,
      bondingCurve,
      true
    );

    // 5. Metadata Account PDA
    const [metadataAccount] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        TOKEN_METADATA_PROGRAM_ID.toBuffer(),
        tokenMint.publicKey.toBuffer()
      ],
      TOKEN_METADATA_PROGRAM_ID
    );

    console.log("Sending launch transaction...");

    // 6. Load program IDL and create program instance
    const idlFile = fs.readFileSync("./target/idl/bump.json", "utf-8");
    const IDL = JSON.parse(idlFile);
    const userProvider = new AnchorProvider(connection, userWallet, {
      commitment: "confirmed",
      preflightCommitment: "confirmed",
    });

    // const userProgram = new Program<Bump>(IDL, userProvider as any);
    const userProgram = new Program<Bump>(IDL as any, userProvider as any);

    // 7. Launch token
    const txHash = await userProgram.rpc.launch(
      "Bump Token", // Token name
      "BMP",  // Symbol
      "https://uaquvqp2wqmemsb6c53f5blrv4iirpamg5bto6s3y2b2zlyje2ta.arweave.net/oCFKwfq0GEZIPhd2XoVxrxCIvAw3Qzd6W8aDrK8JJqY",
      450, // creatorFee as number
      bumpConfig,
      bumpCurve,
      {
        accounts: {
          creator: userWallet.publicKey,
          globalConfig: configPda,
          tokenMint: tokenMint.publicKey,
          bondingCurve: bondingCurve,
          curveTokenAccount: curveTokenAccount,
          tokenMetadataAccount: metadataAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          metadataProgram: TOKEN_METADATA_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        },
        signers: [tokenMint], // Only the mint Keypair is needed
      }
    );

    console.log("✅ Launch successful:", txHash);
    console.log("Token Mint Address:", tokenMint.publicKey.toString());
    console.log("Bonding Curve Address:", bondingCurve.toString());
    console.log("Curve Token Account:", curveTokenAccount.toString());

    return {
      tokenMint: tokenMint.publicKey,
      bondingCurve,
      curveTokenAccount,
      metadataAccount
    };

  } catch (error) {
    console.error("❌ Error launching bump token:", error);
    throw error;
  }
}

// Run only if called directly
if (require.main === module) {
  launchPump().catch(console.error);
}

export { launchPump };
