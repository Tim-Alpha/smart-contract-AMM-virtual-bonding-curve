# Bump FM Token Protocol

A Solana-based automated market maker (AMM) protocol implementing dual-pool bonding curves for continuous token liquidity provision and price discovery.

## Architecture Overview

The Bump FM Token Protocol is a decentralized platform that enables token creators to launch tokens using a sophisticated dual-pool bonding curve mechanism. The protocol employs virtual and real pool reserves to provide continuous liquidity without requiring traditional AMM migration, ensuring perpetual price discovery and trading availability.

## Core Components

### Program Structure
- **Program ID**: `GN8161XTBbmEdxPZsqi2aFJekNk5QnRiPCLr4iUYk2PS`
- **Framework**: Anchor 0.31.0
- **Language**: Rust 2021 Edition

### State Management
- **Config**: Global protocol configuration and parameters
- **BondingCurve**: Per-token dual-pool state management
- **Events**: Comprehensive event emission for indexing and analytics

## Key Features

- **Dual-Pool Architecture**: Virtual pools for pricing, real pools for custody
- **Continuous Liquidity**: Perpetual trading without migration requirements
- **Automated Price Discovery**: AMM-based pricing with configurable parameters
- **Multi-tier Fee Structure**: Project, creator, and transaction fees
- **Pause Mechanism**: Emergency stop functionality for protocol maintenance
- **Authority Management**: Configurable admin controls and upgrades

## Protocol Instructions

### Administrative Functions

#### `configure`
Initializes or updates global protocol parameters including fee structures, virtual reserves, and operational settings.

**Parameters:**
- `authority`: Admin authority public key
- `treasury`: Fee recipient address
- `virtual_sol_reserve`: Virtual SOL reserve amount
- `virtual_token_reserve`: Virtual token reserve amount
- `token_decimals`: Token decimal precision
- `buy_fee_bps`: Buy transaction fee in basis points
- `sell_fee_bps`: Sell transaction fee in basis points
- `project_fee_bps`: Project fee in basis points

#### `toggle_pause`
Enables or disables protocol operations for emergency maintenance.

#### `upgrade_authority`
Transfers administrative authority to a new public key.

### Token Operations

#### `launch`
Creates a new token with associated bonding curve and metadata.

**Parameters:**
- `name`: Token name
- `symbol`: Token symbol
- `uri`: Metadata URI
- `creator_fee_bps`: Creator fee in basis points (max 450 bps)

**Account Requirements:**
- Token mint initialization
- Bonding curve PDA creation
- Associated token account setup
- Metadata account initialization

#### `swap`
Executes token-SOL swaps with three operation modes.

**Parameters:**
- `amount`: Input amount
- `direction`: Operation type (0=buy, 1=sell, 2=buy_exact_tokens)
- `min_out`: Minimum output amount for slippage protection

## Bonding Curve Mathematics

The protocol implements a dual-pool AMM model with the following pricing formulas:

### Virtual Pool Pricing
- **Buy Formula**: `tokens_out = (virtual_token_reserves * sol_in) / (virtual_sol_reserves + sol_in)`
- **Sell Formula**: `sol_out = (virtual_sol_reserves * tokens_in) / (virtual_token_reserves + tokens_in)`
- **Exact Buy**: `sol_in = (virtual_sol_reserves * tokens_out) / (virtual_token_reserves - tokens_out)`

### Reserve Management
- **Virtual Reserves**: Used exclusively for price calculation
- **Real Reserves**: Actual token and SOL custody
- **Atomic Updates**: Both pools updated simultaneously during swaps

## Fee Structure

### Multi-tier Fee System
- **Project Fee**: Protocol revenue (configurable BPS)
- **Creator Fee**: Token creator revenue (max 4.5%)
- **Transaction Fees**: Network and operational costs

### Fee Calculation
```rust
project_fee = amount * project_fee_bps / BPS_DENOMINATOR
creator_fee = amount * creator_fee_bps / BPS_DENOMINATOR
```

## Security Architecture

### Access Control
- **Authority Verification**: All administrative functions require proper authorization
- **PDA Validation**: Program-derived addresses for secure account management
- **Signer Verification**: Cryptographic signature validation for all operations

### Error Handling
- **Arithmetic Safety**: Overflow/underflow protection using checked operations
- **Balance Validation**: Sufficient fund verification before operations
- **State Validation**: Bonding curve state consistency checks
- **Slippage Protection**: Minimum output amount enforcement

### Pause Mechanism
- **Emergency Stop**: Authority-controlled protocol suspension
- **Operation Blocking**: All non-administrative functions disabled when paused
- **State Preservation**: Account states maintained during pause periods

## Event System

### SwapEvent
Emitted for all swap operations with comprehensive transaction data:
- User identification
- Operation direction and amounts
- Fee breakdown (project and creator)
- Token mint reference
- Timestamp

## Development

### Prerequisites
- Rust 1.68.0+
- Solana CLI tools
- Anchor framework 0.31.0

### Build Instructions
```bash
anchor build
```

### Testing
```bash
anchor test
```

## Technical Specifications

### Token Standards
- **SPL Token**: Full SPL token compatibility
- **Metadata**: Token Metadata Program integration
- **Decimals**: Configurable decimal precision (default: 6)

### Account Layouts
- **Config**: 88 bytes (8 + 80)
- **BondingCurve**: 88 bytes (8 + 80)
- **PDA Seeds**: Deterministic address generation

### Error Codes
Comprehensive error enumeration covering:
- Authorization failures
- Arithmetic errors
- Insufficient balances
- Invalid parameters
- State validation failures

## Integration Guidelines

### Client Implementation
- **Account Derivation**: Use provided seed constants for PDA generation
- **Fee Calculation**: Implement client-side fee estimation
- **Slippage Protection**: Set appropriate minimum output amounts
- **Event Handling**: Subscribe to SwapEvent for transaction tracking

### Security Considerations
- **Authority Management**: Secure private key storage for admin functions
- **Fee Validation**: Verify fee calculations match protocol implementation
- **State Verification**: Validate bonding curve state before operations
- **Error Handling**: Implement comprehensive error handling for all operations


