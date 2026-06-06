# Bump Protocol - Program Documentation

## Overview
The Bump Protocol is a Solana-based decentralized token launch platform that utilizes bonding curve mechanics for fair and transparent token distributions. This document provides detailed information about each file in the program folder and their specific functions.

## Program Structure
```
programs/pump/
├── Cargo.toml          # Dependencies and build configuration
├── Xargo.toml          # Cross-compilation configuration
├── Readme.MD           # High-level protocol overview
└── src/
    ├── lib.rs          # Main program entry point and instruction handlers
    ├── consts.rs       # Protocol constants
    ├── errors.rs       # Custom error definitions
    ├── instructions/   # Program instruction implementations
    ├── states/         # Account state structures
    └── utils/          # Utility functions and helpers
```

## File-by-File Documentation

### 1. Cargo.toml
**Purpose**: Defines the project dependencies, build configuration, and features for the Solana program.

**Key Components**:
- **Package Info**: Program name "bump", version 0.1.0, built with Anchor framework
- **Crate Type**: Both `cdylib` (for Solana runtime) and `lib` (for testing)
- **Dependencies**:
  - `anchor-lang`: Core Anchor framework (v0.31.0)
  - `anchor-spl`: SPL token program integration
  - `raydium-cpmm-cpi`: Integration with Raydium's constant product market maker
- **Features**: Includes development, testing, and production configurations

**Use Case**: This file is essential for building the program and managing dependencies. It ensures the program can interact with Solana's token system and Raydium's liquidity pools.

### 2. Xargo.toml
**Purpose**: Configures cross-compilation settings for targeting Solana's BPF (Berkeley Packet Filter) runtime.

**Key Components**:
- **Target**: `bpfel-unknown-unknown` (Solana's BPF target)
- **Std Dependencies**: Empty features for standard library

**Use Case**: Enables the Rust program to compile to Solana's custom instruction set architecture.

### 3. src/lib.rs
**Purpose**: Main program entry point that defines the program ID and implements all instruction handlers.

**Key Components**:
- **Program ID**: `GxqWujxUxBnWi5ZuifJ7VaFfYwFAgLBGTVwxiK5frzmp`
- **Instruction Handlers**:
  - `configure`: Admin function to set global protocol parameters
  - `toggle_pause`: Admin function to pause/unpause the protocol
  - `upgrade_authority`: Admin function to transfer authority
  - `launch`: Creator function to launch new tokens
  - `swap`: User function to buy/sell tokens

**Use Case**: Central hub that routes all program calls to their respective instruction handlers. This is the main interface between the Solana runtime and the protocol logic.

### 4. src/consts.rs
**Purpose**: Defines protocol-wide constants that are used throughout the program.

**Key Components**:
- `INITIAL_PRICE`: 600 lamports per token (base price)
- `TOKEN_DECIMAL`: 6 decimal places for token precision

**Use Case**: Centralizes configuration values to ensure consistency across the protocol and makes it easy to modify protocol parameters.

### 5. src/errors.rs
**Purpose**: Defines custom error types for the protocol with descriptive messages.

**Key Error Categories**:
- **Authorization Errors**: `NotAuthorized`, `PauseAuthorizationFailed`
- **Validation Errors**: `IncorrectValue`, `InvalidDirection`, `CreatorFeeTooHigh`
- **Balance Errors**: `InsufficientSolBalance`, `InsufficientTokenBalance`
- **State Errors**: `CurveAlreadyCompleted`, `ProgramPaused`
- **Calculation Errors**: `OverflowOrUnderflowOccurred`, `CalculationError`

**Use Case**: Provides clear error messages for debugging and user experience, while ensuring proper error handling throughout the protocol.

### 6. src/instructions/mod.rs
**Purpose**: Module declaration file that exports all instruction modules.

**Exported Modules**:
- `configure`: Protocol configuration instructions
- `launch`: Token launch instructions
- `swap`: Token trading instructions
- `toggle_pause`: Pause control instructions

**Use Case**: Organizes instruction modules and provides clean imports for the main program file.

### 7. src/instructions/configure.rs
**Purpose**: Implements protocol configuration and authority management instructions.

**Key Functions**:
- **`Configure`**: Sets up global protocol parameters (admin only)
  - Creates/updates global configuration account
  - Sets authority, fee recipient, curve parameters, and fee percentages
  - Ensures only authorized admin can modify settings

- **`UpgradeAuthority`**: Transfers authority to a new address
  - Only current authority can upgrade
  - Emits `AuthorityUpgraded` event for transparency

**Use Case**: Allows protocol administrators to configure the system parameters and manage protocol governance. This is typically called once during initial setup and occasionally for parameter updates.

### 8. src/instructions/launch.rs
**Purpose**: Implements token launch functionality for creators to launch new tokens on the platform.

**Key Functions**:
- **`Launch`**: Creates new token with bonding curve mechanics
  - Initializes token mint with 6 decimals
  - Creates bonding curve account with configurable parameters
  - Sets up token metadata (name, symbol, URI)
  - Mints initial token supply to bonding curve
  - Revokes mint authority for security

**Key Components**:
- **Token Creation**: SPL token with metadata
- **Bonding Curve Setup**: Initializes curve with target values and slope
- **Security**: Revokes mint authority after creation
- **Events**: Emits `TokenCreated` event for tracking

**Use Case**: Enables token creators to launch new projects on the platform with automated bonding curve mechanics. This is the entry point for new token launches.

### 9. src/instructions/swap.rs
**Purpose**: Implements token trading functionality using the bonding curve mechanics.

**Key Functions**:
- **`Swap`**: Handles all trading operations
  - **Direction 0**: Buy tokens with SOL (standard buy)
  - **Direction 1**: Sell tokens for SOL
  - **Direction 2**: Buy exact token amount (calculate required SOL)

**Key Features**:
- **Fee Handling**: Calculates and distributes platform and creator fees
- **Slippage Protection**: Enforces minimum output amounts
- **Curve Completion**: Automatically detects when funding targets are met
- **Events**: Emits `CurveCompleted` when funding goal is reached

**Use Case**: Core trading mechanism that allows users to buy and sell tokens according to the bonding curve pricing model. This is the primary interaction point for token traders.

### 10. src/instructions/toggle_pause.rs
**Purpose**: Implements emergency pause functionality for the protocol.

**Key Functions**:
- **`TogglePause`**: Switches protocol between active and paused states
  - Only authorized admin can toggle pause
  - Logs pause state changes
  - Prevents all operations when paused

**Use Case**: Emergency control mechanism that allows administrators to halt all protocol operations in case of security issues or critical bugs.

### 11. src/states/mod.rs
**Purpose**: Module declaration file for state management structures.

**Exported Modules**:
- `config`: Global configuration state
- `bonding_curve`: Bonding curve state and logic

**Use Case**: Organizes state modules and provides clean imports for account structures.

### 12. src/states/config.rs
**Purpose**: Defines the global configuration account structure that stores protocol-wide settings.

**Key Fields**:
- **Authority**: Protocol admin address
- **Fee Recipient**: Team wallet for fee collection
- **Paused**: Protocol pause state flag
- **Curve Parameters**: Slope and limit settings
- **Token Supply**: Initial and total token amounts
- **Fee Percentages**: Buy/sell fee rates in basis points

**Use Case**: Central configuration store that determines how the entire protocol operates. This account is created during initial setup and modified by admin instructions.

### 13. src/states/bonding_curve.rs
**Purpose**: Core bonding curve implementation that manages token economics and trading logic.

**Key Components**:
- **State Management**: Tracks token/SOL reserves and completion status
- **Mathematical Functions**: Implements exponential bonding curve formulas
- **Trading Logic**: Handles buy, sell, and exact token purchases
- **Fee Distribution**: Manages platform and creator fee collection

**Key Functions**:
- **`initialize`**: Sets up curve parameters and validation
- **`buy`**: Standard token purchase with SOL
- **`buy_exact_tokens`**: Purchase specific token amount
- **`sell`**: Token sale for SOL
- **`get_amount_out`**: Calculates token output for SOL input
- **`get_funds_received`**: Calculates SOL output for token input

**Mathematical Formulas**:
- **Buy**: `x₁ = ln(e^(b*x₀) + (Δy * b / a)) / b - x₀`
- **Sell**: `Δy = (a/b) * (e^(b*x₀) - e^(b*(x₀-Δx)))`
- **Parameters**: `b = curve_slope / target_tokens`, `a = (target_sol * b) / (e^(b*target_tokens) - 1)`

**Use Case**: Heart of the protocol that determines token pricing, manages liquidity, and ensures fair token distribution according to the bonding curve model.

### 14. src/utils/mod.rs
**Purpose**: Module declaration file for utility functions.

**Exported Modules**:
- `calc`: Mathematical calculation utilities
- `transfer`: Token and SOL transfer utilities
- `pause`: Pause state checking utilities

**Use Case**: Organizes utility modules and provides clean imports for helper functions.

### 15. src/utils/calc.rs
**Purpose**: Provides mathematical utility functions for decimal conversions.

**Key Functions**:
- **`convert_to_float`**: Converts u64 values to f64 with decimal precision
- **`convert_from_float`**: Converts f64 values back to u64 with decimal precision

**Use Case**: Handles precision conversions between integer representations (used by Solana) and floating-point calculations (used in bonding curve math).

### 16. src/utils/pause.rs
**Purpose**: Provides pause state checking functionality.

**Key Functions**:
- **`check_not_paused`**: Validates that protocol is not paused before operations

**Use Case**: Utility function used throughout the protocol to ensure operations are only allowed when the protocol is active.

### 17. src/utils/transfer.rs
**Purpose**: Implements secure token and SOL transfer functions with proper error handling.

**Key Functions**:
- **`sol_transfer_from_user`**: Transfers SOL from user to destination
- **`sol_transfer_with_signer`**: Transfers SOL from PDA using signer seeds
- **`token_transfer_user`**: Transfers SPL tokens from user account
- **`token_transfer_with_signer`**: Transfers SPL tokens from PDA using signer seeds
- **`sol_transfer_program_accounts`**: Direct SOL transfer between program accounts

**Key Features**:
- **Security**: Proper authority validation and signer verification
- **Error Handling**: Comprehensive balance and overflow checks
- **PDA Support**: Handles transfers from program-derived addresses

**Use Case**: Provides secure and reliable transfer mechanisms for both SOL and SPL tokens throughout the protocol. These functions ensure proper asset movement while maintaining security.

## Protocol Flow

### 1. Initial Setup
1. **Configure**: Admin sets global protocol parameters
2. **Authority Setup**: Establishes admin controls and fee structures

### 2. Token Launch
1. **Launch**: Creator launches new token with bonding curve
2. **Initialization**: Token mint and bonding curve accounts created
3. **Metadata**: Token information and creator fees set

### 3. Trading Phase
1. **Buy**: Users purchase tokens with SOL according to curve
2. **Sell**: Users sell tokens back for SOL
3. **Fee Collection**: Platform and creator fees distributed
4. **Curve Progression**: Price increases as more tokens sold

### 4. Completion
1. **Target Reached**: Bonding curve reaches funding goal
2. **Curve Completed**: Protocol marks curve as finished
3. **Liquidity Migration**: Tokens and SOL ready for Raydium integration

## Security Features

- **Authority Controls**: Admin-only functions for critical operations
- **Pause Mechanism**: Emergency stop capability for security issues
- **Fee Validation**: Maximum fee limits to prevent abuse
- **Balance Checks**: Comprehensive validation of all transfers
- **Overflow Protection**: Safe mathematical operations throughout
- **PDA Security**: Proper signer seed validation for program accounts

## Integration Points

- **SPL Token Program**: For token creation and transfers
- **Metadata Program**: For token information storage
- **System Program**: For SOL transfers and account creation
- **Raydium CPI**: For future liquidity pool integration

This protocol provides a complete, secure, and efficient token launch platform with automated bonding curve mechanics, making it easy for creators to launch tokens and for users to participate in fair token distributions.
