use crate::error::PumpError;
use anchor_lang::prelude::*;
use std::convert::TryInto;

/// Bonding curve account (dual-pool)
/// - Virtual pool: pricing (AMM)
/// - Real pool: custody (actual token & SOL balances)
#[account]
pub struct BondingCurve {
    // Token mint this curve is for
    pub mint: Pubkey,

    // Token economics
    pub total_supply: u64,  // total token supply (base units)
    pub target_tokens: u64, // funding target in tokens

    // Virtual pool reserves (pricing engine)
    pub virtual_sol_reserves: u64,
    pub virtual_token_reserves: u64,

    // Creator fee stored as BPS for bookkeeping (fees are applied by swap instruction)
    pub creator_fee_bps: u16, // 100 bps = 1%

    // Creator payout address
    pub creator: Pubkey,

    // Real pool reserves (custody)
    pub real_token_reserves: u64,
    pub real_sol_reserves: u64,

    // PDA bump
    pub bump: u8,

    // Padding for future fields
    pub _padding: [u8; 5],
}

impl BondingCurve {
    pub const SEED_PREFIX: &'static str = "bonding-curve";
    pub const LEN: usize = 8 + 8*32 + 8*8 + 2 + 1 + 5; // Updated length calculation
    
    pub fn initialize(
        &mut self,
        mint: Pubkey,
        total_supply: u64,
        target_tokens: u64,
        creator_fee_bps: u16,
        creator: Pubkey,
        initial_virtual_sol: u64,
        initial_virtual_tokens: u64,
        initial_real_sol: u64,
        initial_real_tokens: u64,
        bump: u8,
    ) -> Result<()> {
        // Store mint
        self.mint = mint;

        // Token economics
        self.total_supply = total_supply;
        self.target_tokens = target_tokens;

        // Fees + creator
        self.creator_fee_bps = creator_fee_bps;
        self.creator = creator;

        // Virtual pool reserves (pricing engine)
        self.virtual_sol_reserves = initial_virtual_sol;
        self.virtual_token_reserves = initial_virtual_tokens;

        // Real pool reserves (custody)
        self.real_sol_reserves = initial_real_sol;
        self.real_token_reserves = initial_real_tokens;

        // PDA bump
        self.bump = bump;

        // padding stays untouched
        self._padding = [0; 5];

        Ok(())
    }

    /// Signer seeds for CPIs that require PDA signing
    pub fn signer_seeds(&self) -> [&[u8]; 3] {
        [
            Self::SEED_PREFIX.as_bytes(),
            self.mint.as_ref(),
            std::slice::from_ref(&self.bump),
        ]
    }

    // ----------------------------------------------------------------
    // Pricing helpers (pure math). These DO NOT transfer funds or handle fees.
    // All returned "amounts" are gross amounts according to AMM formulas.
    // ----------------------------------------------------------------

    /// Compute tokens out for a given SOL input (ΔSOL) using virtual pool AMM:
    /// dx = (Vtokens * ΔSOL) / (Vsol + ΔSOL)
    pub fn get_amount_out_from_sol(&self, delta_sol: u64) -> Result<u64> {
        if delta_sol == 0 {
            return Ok(0);
        }

        let vt = self.virtual_token_reserves as u128;
        let vs = self.virtual_sol_reserves as u128;
        let d = delta_sol as u128;

        let denom = vs.checked_add(d).ok_or(PumpError::ArithmeticError)?;
        let out128 = vt
            .checked_mul(d)
            .ok_or(PumpError::ArithmeticError)?
            .checked_div(denom)
            .ok_or(PumpError::ArithmeticError)?;

        let out_u64: u64 = out128.try_into().map_err(|_| PumpError::ArithmeticError)?;
        // cap by actual tokens available in real pool
        Ok(out_u64.min(self.real_token_reserves))
    }

    /// Compute SOL out for a given token input (ΔTokens) using virtual pool AMM:
    /// dy = (Vsol * ΔTokens) / (Vtokens + ΔTokens)
    pub fn get_sol_out_from_tokens(&self, delta_tokens: u64) -> Result<u64> {
        if delta_tokens == 0 {
            return Ok(0);
        }

        let vt = self.virtual_token_reserves as u128;
        let vs = self.virtual_sol_reserves as u128;
        let d = delta_tokens as u128;

        let denom = vt.checked_add(d).ok_or(PumpError::ArithmeticError)?;
        let out128 = vs
            .checked_mul(d)
            .ok_or(PumpError::ArithmeticError)?
            .checked_div(denom)
            .ok_or(PumpError::ArithmeticError)?;

        let out_u64: u64 = out128.try_into().map_err(|_| PumpError::ArithmeticError)?;
        // cap by real SOL available in real pool
        Ok(out_u64.min(self.real_sol_reserves))
    }

    /// Compute SOL input required for exact token output using virtual pool:
    /// sol_input = (Vsol * ΔTokens) / (Vtokens - ΔTokens)
    pub fn get_sol_in_for_exact_tokens(&self, token_amount: u64) -> Result<u64> {
        if token_amount == 0 {
            return Ok(0);
        }

        let vt = self.virtual_token_reserves as u128;
        let vs = self.virtual_sol_reserves as u128;
        let d = token_amount as u128;

        // prevent underflow or divide-by-zero
        if d >= vt {
            return Err(PumpError::InvalidTokenAmount.into());
        }

        let denom = vt.checked_sub(d).ok_or(PumpError::ArithmeticError)?;
        let in128 = vs
            .checked_mul(d)
            .ok_or(PumpError::ArithmeticError)?
            .checked_div(denom)
            .ok_or(PumpError::ArithmeticError)?;

        let in_u64: u64 = in128.try_into().map_err(|_| PumpError::ArithmeticError)?;
        Ok(in_u64)
    }

    // ----------------------------------------------------------------
    // Reserve updates (signed deltas). Use these to mutate the curve state
    // after transfers have been performed by the swap instruction.
    // ----------------------------------------------------------------

    // internal helper — apply signed delta to a u64 safely
    fn apply_u64_delta(base: u64, delta: i128) -> Result<u64> {
        if delta >= 0 {
            let add = delta as u128;
            let res = (base as u128)
                .checked_add(add)
                .ok_or(PumpError::OverflowOrUnderflowOccurred)?;
            Ok(res.try_into().map_err(|_| PumpError::ArithmeticError)?)
        } else {
            let sub = (-delta) as u128;
            let base128 = base as u128;
            if sub > base128 {
                return Err(PumpError::OverflowOrUnderflowOccurred.into());
            }
            let res = base128
                .checked_sub(sub)
                .ok_or(PumpError::OverflowOrUnderflowOccurred)?;
            Ok(res.try_into().map_err(|_| PumpError::ArithmeticError)?)
        }
    }

    /// Apply signed deltas to real & virtual reserves atomically.
    pub fn update_reserves_signed(
        &mut self,
        real_sol_delta: i128,
        real_token_delta: i128,
        virtual_sol_delta: i128,
        virtual_token_delta: i128,
    ) -> Result<()> {
        self.real_sol_reserves = Self::apply_u64_delta(self.real_sol_reserves, real_sol_delta)?;
        self.real_token_reserves =
            Self::apply_u64_delta(self.real_token_reserves, real_token_delta)?;
        self.virtual_sol_reserves =
            Self::apply_u64_delta(self.virtual_sol_reserves, virtual_sol_delta)?;
        self.virtual_token_reserves =
            Self::apply_u64_delta(self.virtual_token_reserves, virtual_token_delta)?;
        Ok(())
    }

    // ----------------------------------------------------------------
    // High level trade helpers (math + reserve updates only)
    // - These functions expect fees to have been handled by the swap/instruction layer.
    // - For buys: `buy_with_net_sol` takes the NET SOL (after fees) and updates pool by NET.
    // - For sells: `sell_tokens_for_gross_sol` takes token amount and updates pool by GROSS SOL (pool pays gross).
    // ----------------------------------------------------------------

    /// Buy: the swap instruction should compute fees and pass `net_sol` (amount that actually goes into the pool).
    /// Returns tokens_out (amount of tokens the pool will transfer to the user).
    pub fn buy_with_net_sol(&mut self, net_sol: u64) -> Result<u64> {
        // calculate tokens out from net SOL using virtual pool
        let tokens_out = self.get_amount_out_from_sol(net_sol)?;

        // update real and virtual reserves (pool receives net SOL, sends tokens_out)
        self.update_reserves_signed(
            net_sol as i128,       // real SOL increases
            -(tokens_out as i128), // real tokens decrease
            net_sol as i128,       // virtual SOL increases
            -(tokens_out as i128), // virtual tokens decrease
        )?;

        Ok(tokens_out)
    }

    /// Sell: user sends `token_in` to pool. This returns the GROSS SOL amount that pool must pay out (before fees).
    /// Swap instruction will compute fees on this gross amount and route them to recipients; pool decreases SOL by gross.
    pub fn sell_tokens_for_gross_sol(&mut self, token_in: u64) -> Result<u64> {
        // compute gross SOL out according to virtual pool
        let sol_out_gross = self.get_sol_out_from_tokens(token_in)?;

        // update reserves: real tokens increase (pool received tokens), real SOL decreases by gross (pool pays gross)
        self.update_reserves_signed(
            -(sol_out_gross as i128), // real SOL decreases
            token_in as i128,         // real tokens increase
            -(sol_out_gross as i128), // virtual SOL decreases
            token_in as i128,         // virtual tokens increase
        )?;

        Ok(sol_out_gross)
    }

    /// Buy exact tokens: compute SOL needed (gross) to deliver `tokens_out` to user (fees applied by swap handler).
    /// Note: The swap handler should compute fees on the SOL input (gross) and ensure the user pays gross = net + fees.
    pub fn compute_sol_in_for_exact_tokens(&self, tokens_out: u64) -> Result<u64> {
        self.get_sol_in_for_exact_tokens(tokens_out)
    }
}