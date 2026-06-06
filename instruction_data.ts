// Create launch instruction data manually
import { web3, BN,BorshCoder } from "@coral-xyz/anchor";
async function createLaunchInstructionData(name: string, symbol: string, uri: string) {
    // Use Anchor's coder
    const coder = new BorshCoder(IDL);
    
    // Encode the instruction
    const data = coder.instruction.encode(
      "launch", // method name
      { 
        name, 
        symbol, 
        uri 
      }
    );
    
    return data.toString('hex');
  }
  
  // Example usage
  const instructionData = await createLaunchInstructionData(
    " Token", 
    " TokC", 
    "https://ipfs.io/ipfs/QmeJadRwrxYWjuxAcwcP95KZEjppiYsLqbyRbbMjkSoSNz"
  );
  
  console.log(instructionData);


//   const coder = new BorshCoder(IDL);
//   const decodedLaunchData = coder.instruction.decode(launchIx.data);
//   console.log(decodedLaunchData);