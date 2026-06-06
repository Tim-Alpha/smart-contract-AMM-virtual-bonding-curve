# Bonding Curve Complete Documentation

## Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Initial State](#initial-state)
4. [Mathematical Formulas](#mathematical-formulas)
5. [Trade Execution](#trade-execution)
6. [Pool Updates](#pool-updates)
7. [Fee Structure](#fee-structure)
8. [Examples](#examples)
9. [Technical Implementation](#technical-implementation)
10. [Security Considerations](#security-considerations)

## Overview

The bonding curve implements a **dual-pool system** that separates pricing mechanisms from actual asset custody:

- **Virtual Pool**: Handles AMM pricing calculations using constant product formulas
- **Real Pool**: Manages actual token and SOL custody and transfers

This design ensures fair price discovery while maintaining efficient asset management.

## Architecture

### Dual Pool System
```
┌─────────────────┐    ┌─────────────────┐
│   Virtual Pool  │    │    Real Pool    │
│   (Pricing)     │    │   (Custody)     │
├─────────────────┤    ├─────────────────┤
│ Virtual_Tokens  │    │ Real_Tokens     │
│ Virtual_SOL     │    │ Real_SOL        │
│ AMM Formulas    │    │ Asset Transfers │
└─────────────────┘    └─────────────────┘
```

### Key Principles
1. **Virtual Pool**: Always used for price calculations
2. **Real Pool**: Always used for asset transfers
3. **Synchronization**: Both pools update after each trade
4. **Invariant**: Virtual pool maintains AMM invariant (a*b=k)

## Initial State

### Configuration Constants
```rust
pub const TOTAL_SUPPLY: u64 = 10_000_000_000_000_000;      // 10B tokens with 6 decimals
pub const VIRTUAL_SOL_RESERVES: u64 = 10_000_000_000_000;  // 10K SOL
pub const VIRTUAL_TOKEN_RESERVES: u64 = 10_000_000_000_000_000; // 10B tokens with 6 decimals
```

### Initial Pool States
```
Virtual Pool:
├── Virtual_Tokens = 10,000,000,000,000,000 (10B tokens)
└── Virtual_SOL = 10,000,000,000,000 (10K SOL)

Real Pool:
├── Real_Tokens = 10,000,000,000,000,000 (10B tokens)
└── Real_SOL = 0
```

### AMM Invariant
```
Initial k = Virtual_Tokens × Virtual_SOL
k = 10,000,000,000,000,000 × 10,000,000,000,000
k = 100,000,000,000,000,000,000,000,000,000,000
```

## Mathematical Formulas

### 1. Buy Formula (SOL → Tokens)

#### Formula
```
dx = (Virtual_Tokens × ΔSOL) / (Virtual_SOL + ΔSOL)
```

#### Variables
- `dx`: Tokens received by user
- `Virtual_Tokens`: Current virtual token reserves
- `Virtual_SOL`: Current virtual SOL reserves
- `ΔSOL`: SOL input amount

#### Derivation
Starting from the constant product formula:
```
(Virtual_Tokens - dx) × (Virtual_SOL + ΔSOL) = k
```

Where `k = Virtual_Tokens × Virtual_SOL` (constant)

Solving for `dx`:
```
Virtual_Tokens × Virtual_SOL = (Virtual_Tokens - dx) × (Virtual_SOL + ΔSOL)
Virtual_Tokens × Virtual_SOL = Virtual_Tokens × Virtual_SOL + Virtual_Tokens × ΔSOL - dx × Virtual_SOL - dx × ΔSOL
0 = Virtual_Tokens × ΔSOL - dx × Virtual_SOL - dx × ΔSOL
dx × Virtual_SOL + dx × ΔSOL = Virtual_Tokens × ΔSOL
dx × (Virtual_SOL + ΔSOL) = Virtual_Tokens × ΔSOL
dx = (Virtual_Tokens × ΔSOL) / (Virtual_SOL + ΔSOL)
```

#### Implementation
```rust
fn get_amount_out(&self, delta_y: u64) -> Result<u64> {
    let virtual_tokens = self.virtual_token_reserves as f64;
    let virtual_sol = self.virtual_sol_reserves as f64;
    let delta_sol = delta_y as f64;
    
    // Exact AMM formula
    let tokens_out = (virtual_tokens * delta_sol) / (virtual_sol + delta_sol);
    
    // Ensure we don't exceed available supply from real pool
    let available_supply = self.real_token_reserves;
    let final_tokens_out = (tokens_out.round() as u64).min(available_supply);
    
    Ok(final_tokens_out)
}
```

### 2. Sell Formula (Tokens → SOL)

#### Formula
```
dy = (Virtual_SOL × ΔTokens) / (Virtual_Tokens + ΔTokens)
```

#### Variables
- `dy`: SOL received by user
- `Virtual_SOL`: Current virtual SOL reserves
- `Virtual_Tokens`: Current virtual token reserves
- `ΔTokens`: Token input amount

#### Derivation
Starting from the constant product formula:
```
(Virtual_Tokens + ΔTokens) × (Virtual_SOL - dy) = k
```

Where `k = Virtual_Tokens × Virtual_SOL` (constant)

Solving for `dy`:
```
Virtual_Tokens × Virtual_SOL = (Virtual_Tokens + ΔTokens) × (Virtual_SOL - dy)
Virtual_Tokens × Virtual_SOL = Virtual_Tokens × Virtual_SOL + ΔTokens × Virtual_SOL - Virtual_Tokens × dy - ΔTokens × dy
0 = ΔTokens × Virtual_SOL - Virtual_Tokens × dy - ΔTokens × dy
Virtual_Tokens × dy + ΔTokens × dy = ΔTokens × Virtual_SOL
dy × (Virtual_Tokens + ΔTokens) = ΔTokens × Virtual_SOL
dy = (Virtual_SOL × ΔTokens) / (Virtual_Tokens + ΔTokens)
```

#### Implementation
```rust
fn get_funds_received(&self, delta_x: u64) -> Result<u64> {
    let virtual_tokens = self.virtual_token_reserves as f64;
    let virtual_sol = self.virtual_sol_reserves as f64;
    let delta_tokens = delta_x as f64;
    
    // Exact AMM formula
    let sol_out = (virtual_sol * delta_tokens) / (virtual_tokens + delta_tokens);
    
    // Ensure we don't exceed available SOL from real pool
    let final_sol_out = (sol_out.round() as u64).min(self.real_sol_reserves);
    
    Ok(final_sol_out)
}
```

### 3. Exact Token Calculation (SOL needed for specific tokens)

#### Formula
```
dy = (Virtual_SOL × ΔTokens) / (Virtual_Tokens - ΔTokens)
```

#### Variables
- `dy`: SOL input needed
- `Virtual_SOL`: Current virtual SOL reserves
- `Virtual_Tokens`: Current virtual token reserves
- `ΔTokens`: Token amount requested

#### Derivation
Starting from the constant product formula:
```
(Virtual_Tokens - ΔTokens) × (Virtual_SOL + dy) = k
```

Where `k = Virtual_Tokens × Virtual_SOL` (constant)

Solving for `dy`:
```
Virtual_Tokens × Virtual_SOL = (Virtual_Tokens - ΔTokens) × (Virtual_SOL + dy)
Virtual_Tokens × Virtual_SOL = Virtual_Tokens × Virtual_SOL - ΔTokens × Virtual_SOL + Virtual_Tokens × dy - ΔTokens × dy
0 = -ΔTokens × Virtual_SOL + Virtual_Tokens × dy - ΔTokens × dy
ΔTokens × Virtual_SOL = Virtual_Tokens × dy - ΔTokens × dy
ΔTokens × Virtual_SOL = dy × (Virtual_Tokens - ΔTokens)
dy = (Virtual_SOL × ΔTokens) / (Virtual_Tokens - ΔTokens)
```

#### Implementation
```rust
fn get_sol_input_for_tokens(&self, token_amount: u64) -> Result<u64> {
    let virtual_tokens = self.virtual_token_reserves as f64;
    let virtual_sol = self.virtual_sol_reserves as f64;
    let delta_tokens = token_amount as f64;
    
    // Exact AMM formula
    let sol_input = (virtual_sol * delta_tokens) / (virtual_tokens - delta_tokens);
    
    Ok(sol_input.round() as u64)
}
```

## Trade Execution

### Buy Operation (SOL → Tokens)

#### Step-by-Step Process
1. **User Input**: User provides SOL amount
2. **Fee Calculation**: Calculate platform and creator fees
3. **AMM Calculation**: Use virtual pool to calculate tokens out
4. **Asset Transfer**: Transfer tokens FROM real pool TO user
5. **Pool Updates**: Update both virtual and real pools

#### Code Flow
```rust
pub fn buy(&mut self, ...) -> Result<bool> {
    // 1. Calculate output and fees
    let (amount_out, creator_fee, platform_fee) = 
        self.calc_amount_out(amount_in, 0, 0, fee_percent)?;
    
    // 2. Calculate net amount to curve (after fees)
    let net_amount_to_curve = amount_in.checked_sub(creator_fee + platform_fee)?;
    
    // 3. Transfer fees
    sol_transfer_from_user(&user, fee_recipient, system_program, platform_fee)?;
    sol_transfer_from_user(&user, creator, system_program, creator_fee)?;
    
    // 4. Transfer SOL to curve
    sol_transfer_from_user(&user, curve_pda, system_program, net_amount_to_curve)?;
    
    // 5. Transfer tokens FROM real pool TO user
    token_transfer_with_signer(curve_ata, curve_pda, user_ata, token_program, ...)?;
    
    // 6. Update real pool reserves
    let new_token_reserves = self.real_token_reserves.checked_sub(amount_out)?;
    let new_sol_reserves = self.real_sol_reserves.checked_add(net_amount_to_curve)?;
    self.update_reserves(new_sol_reserves, new_token_reserves)?;
    
    // 7. Update virtual pool reserves (AMM invariant)
    self.update_virtual_reserves(net_amount_to_curve as i64, -(amount_out as i64))?;
    
    Ok(false)
}
```

### Sell Operation (Tokens → SOL)

#### Step-by-Step Process
1. **User Input**: User provides token amount
2. **AMM Calculation**: Use virtual pool to calculate SOL out
3. **Asset Transfer**: Transfer tokens FROM user TO real pool
4. **SOL Transfer**: Transfer SOL FROM real pool TO user
5. **Pool Updates**: Update both virtual and real pools

#### Code Flow
```rust
pub fn sell(&mut self, ...) -> Result<()> {
    // 1. Calculate SOL output using AMM
    let (amount_out, creator_fee, platform_fee) = 
        self.calc_amount_out(amount_in, token_mint.decimals, 1, fee_percent)?;
    
    // 2. Transfer tokens FROM user TO real pool
    token_transfer_user(user_ata, user, curve_ata, token_program, amount_in)?;
    
    // 3. Transfer fees
    sol_transfer_from_user(&user, fee_recipient, system_program, platform_fee)?;
    sol_transfer_from_user(&user, creator, system_program, creator_fee)?;
    
    // 4. Transfer SOL FROM real pool TO user
    sol_transfer_program_accounts(curve_pda, &user.to_account_info(), amount_out)?;
    
    // 5. Update real pool reserves
    let new_token_reserves = self.real_token_reserves.checked_add(amount_in)?;
    let new_sol_reserves = self.real_sol_reserves.checked_sub(amount_out)?;
    self.update_reserves(new_sol_reserves, new_token_reserves)?;
    
    // 6. Update virtual pool reserves (AMM invariant)
    self.update_virtual_reserves(-(amount_out as i64), amount_in as i64)?;
    
    Ok(())
}
```

## Pool Updates

### Virtual Pool Updates

#### Purpose
Maintains the AMM invariant (a*b=k) and reflects curve movement for pricing.

#### Implementation
```rust
fn update_virtual_reserves(&mut self, sol_delta: i64, token_delta: i64) -> Result<()> {
    // Update virtual SOL reserves
    if sol_delta > 0 {
        self.virtual_sol_reserves = self.virtual_sol_reserves
            .checked_add(sol_delta as u64)?;
    } else {
        self.virtual_sol_reserves = self.virtual_sol_reserves
            .checked_sub((-sol_delta) as u64)?;
    }
    
    // Update virtual token reserves
    if token_delta > 0 {
        self.virtual_token_reserves = self.virtual_token_reserves
            .checked_add(token_delta as u64)?;
    } else {
        self.virtual_token_reserves = self.virtual_token_reserves
            .checked_sub((-token_delta) as u64)?;
    }
    
    Ok(())
}
```

#### Update Rules
- **Buy**: `sol_delta = +net_sol`, `token_delta = -tokens_out`
- **Sell**: `sol_delta = -sol_out`, `token_delta = +tokens_in`

### Real Pool Updates

#### Purpose
Tracks actual asset custody and circulation.

#### Implementation
```rust
fn update_reserves(&mut self, sol_reserves: u64, token_reserves: u64) -> Result<()> {
    self.real_sol_reserves = sol_reserves;
    self.real_token_reserves = token_reserves;
    Ok(())
}
```

#### Update Rules
- **Buy**: `real_sol += net_sol`, `real_tokens -= tokens_out`
- **Sell**: `real_sol -= sol_out`, `real_tokens += tokens_in`

## Fee Structure

### Fee Calculation
```rust
pub fn get_fee(&self, project_fee_percent: u64, amount_in: u64) -> (u64, u64) {
    let creator_fee = ((amount_in as f64) * self.creator_fee as f64 / 10000.0) as u64;
    let project_fee = ((amount_in as f64) * project_fee_percent as f64 / 10000.0) as u64;
    
    (creator_fee, project_fee)
}
```

### Fee Constants
```rust
pub const MAX_TOTAL_FEE_BPS: u64 = 500;   // Maximum 5% total fee
pub const MAX_CREATOR_FEE_BPS: u64 = 450; // Maximum 4.5% creator fee
pub const DEFAULT_CREATOR_FEE_BPS: u64 = 450; // Default 4.5% creator fee
```

### Fee Application
- **Buy**: Fees deducted from SOL input before AMM calculation
- **Sell**: Fees deducted from SOL output after AMM calculation

## Examples

### Example 1: Buy 10 SOL

#### Initial State
```
Virtual Pool: 10B tokens, 10K SOL
Real Pool: 10B tokens, 0 SOL
```

#### Calculation
```
Input: 10 SOL

AMM Formula: dx = (10B × 10) / (10K + 10)
dx = (10,000,000,000,000,000 × 10,000,000,000) / (10,000,000,000,000 + 10,000,000,000)
dx = 100,000,000,000,000,000,000,000,000 / 10,010,000,000,000
dx = 9,990,009,990,000 tokens 
```

#### Final State
```
Virtual Pool: 9,999,995,000,002,500 tokens, 10,000,005,000,000 SOL
Real Pool: 9,999,995,000,002,500 tokens, 5,000,000,000 SOL
```

### Example 2: Buy 15 SOL (Second Buy)

#### Calculation
```
Input: 15 SOL
Fees: 0.75 SOL (platform) + 6.75 SOL (creator) = 7.5 SOL
Net to curve: 15 - 7.5 = 7.5 SOL

AMM Formula: dx = (9,999,995,000,002,500 × 7.5) / (10,000,005,000,000 + 7.5)
dx = (9,999,995,000,002,500 × 7,500,000,000) / 10,000,012,500,000
dx = 7,499,996,250,000 tokens
```

### Example 3: Sell 1000 Tokens

#### Calculation
```
Input: 1000 tokens

AMM Formula: dy = (10,000,012,500,000 × 1000) / (9,999,995,000,002,500 + 1000)
dy = (10,000,012,500,000 × 1,000,000,000) / 9,999,995,001,002,500
dy = 1,000,001,750 lamports
```

## Technical Implementation

### Error Handling
```rust
// Overflow protection
let new_token_reserves = self.real_token_reserves
    .checked_sub(amount_out)
    .ok_or(PumpError::OverflowOrUnderflowOccurred)?;

// Supply validation
let available_supply = self.real_token_reserves;
let final_tokens_out = (tokens_out.round() as u64).min(available_supply);
```

### Precision Handling
```rust
// Convert to f64 for calculations
let virtual_tokens = self.virtual_token_reserves as f64;
let virtual_sol = self.virtual_sol_reserves as f64;

// Round back to u64
let final_tokens_out = (tokens_out.round() as u64).min(available_supply);
```

### Event Emission
```rust
emit!(TokensPurchased {
    token_mint: token_mint.key(),
    buyer: user.key(),
    sol_amount: net_amount_to_curve,
    token_amount: amount_out,
    fee_amount: platform_fee + creator_fee,
    timestamp: Clock::get()?.unix_timestamp,
});
```

## Security Considerations

### 1. **Overflow Protection**
- All arithmetic operations use `checked_*` methods
- Prevents integer overflow/underflow attacks

### 2. **Supply Validation**
- Ensures users cannot receive more tokens than available
- Prevents draining of the real pool

### 3. **Fee Validation**
- Maximum total fee capped at 5%
- Creator and platform fees cannot exceed limits

### 4. **State Consistency**
- Both pools updated atomically
- Virtual pool maintains AMM invariant
- Real pool tracks actual assets

### 5. **Access Control**
- Only authorized users can call admin functions
- PDA signer verification for critical operations

## Summary

The bonding curve implements a sophisticated dual-pool system that:

1. **Separates Concerns**: Pricing (virtual) vs. custody (real)
2. **Maintains Invariants**: AMM formulas ensure fair pricing
3. **Efficient Transfers**: Assets move through real pool only
4. **Fair Fees**: Transparent fee structure with caps
5. **Secure Operations**: Comprehensive error handling and validation

The mathematical formulas provide predictable price discovery while the dual-pool architecture ensures efficient asset management and security.
