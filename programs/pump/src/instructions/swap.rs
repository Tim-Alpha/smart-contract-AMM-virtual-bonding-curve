use crate::{
    error::PumpError,
    states::{BondingCurve, Config},
    utils::{pause::check_not_paused, transfers, fees},
};
use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{Mint, Token, TokenAccount},
};
use crate::events::SwapEvent;

#[derive(Accounts)]
pub struct Swap<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [BondingCurve::SEED_PREFIX.as_bytes(), token_mint.key().as_ref()],
        bump = bonding_curve.bump
    )]
    pub bonding_curve: Account<'info, BondingCurve>,

    pub global_config: Account<'info, Config>,

    #[account(mut)]
    pub fee_recipient: SystemAccount<'info>,

    #[account(
        mut,
        address = bonding_curve.creator
    )]
    pub creator: SystemAccount<'info>,

    #[account(mut)]
    pub user_token_account: Option<Account<'info, TokenAccount>>,

    #[account(
        mut,
        associated_token::mint = token_mint,
        associated_token::authority = bonding_curve
    )]
    pub curve_token_vault: Account<'info, TokenAccount>,

    pub token_mint: Account<'info, Mint>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub rent: Sysvar<'info, Rent>,
}

impl<'info> Swap<'info> {
    pub fn process(
        &mut self,
        amount: u64,
        direction: u8, // 0 = buy, 1 = sell, 2 = buy_exact_tokens
        min_out: u64,
    ) -> Result<()> {
        check_not_paused(&self.global_config)?;
        
        // --- Fees ---
        let (project_fee_bps, creator_fee_bps) =
            (self.global_config.project_fee_bps, self.bonding_curve.creator_fee_bps);

        match direction {
            0 => self.buy(amount, min_out, project_fee_bps, creator_fee_bps)?,
            1 => self.sell(amount, min_out, project_fee_bps, creator_fee_bps)?,
            2 => self.buy_exact_tokens(amount, min_out, project_fee_bps, creator_fee_bps)?,
            _ => return Err(PumpError::InvalidDirection.into()),
        };

        Ok(())
    }

    fn buy(
        &mut self,
        sol_in: u64,
        min_out: u64,
        project_fee_bps: u16,
        creator_fee_bps: u16,
    ) -> Result<()> {
        // --- Calculate fees ---
        let (project_fee, creator_fee) =
            fees::calculate_fees(sol_in, project_fee_bps, creator_fee_bps)?;

        // Calculate net SOL that goes into the pool
        let net_sol = sol_in;

        let user_token_account = match &self.user_token_account {
            Some(account) => account,
            None => return Err(PumpError::MissingTokenAccount.into()),
        };
        
        // --- Transfer fees and net SOL directly from user ---
        if project_fee > 0 {
            transfers::sol_transfer_from_user(
                &self.user,
                &self.fee_recipient.to_account_info(),
                &self.system_program.to_account_info(),
                project_fee,
            )?;
        }
        if creator_fee > 0 {
            transfers::sol_transfer_from_user(
                &self.user,
                &self.creator.to_account_info(),
                &self.system_program.to_account_info(),
                creator_fee,
            )?;
        }
        // send net sol to bonding curve
        transfers::sol_transfer_from_user(
            &self.user,
            &self.bonding_curve.to_account_info(),
            &self.system_program.to_account_info(),
            net_sol,
        )?;

        // --- Buy tokens with net SOL ---
        let tokens_out = self.bonding_curve.buy_with_net_sol(net_sol)?;
        require!(tokens_out >= min_out, PumpError::SlippageExceeded);

        // --- Transfer tokens from curve to user ---
        let signer = self.bonding_curve.signer_seeds();
        let signer_seeds: &[&[&[u8]]] = &[&signer];
        
        transfers::token_transfer_with_signer(
            &self.curve_token_vault.to_account_info(),
            &self.bonding_curve.to_account_info(),
            &user_token_account.to_account_info(),
            &self.token_program.to_account_info(),
            signer_seeds,
            tokens_out,
        )?;

        emit!(SwapEvent {
            user: self.user.key(),
            direction: 0,
            amount_in: sol_in,
            amount_out: tokens_out,
            project_fee,
            creator_fee,
            mint: self.token_mint.key(),
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    fn sell(
        &mut self,
        tokens_in: u64,
        min_out: u64,
        project_fee_bps: u16,
        creator_fee_bps: u16,
    ) -> Result<()> {
        let user_token_account = match &self.user_token_account {
            Some(account) => account,
            None => return Err(PumpError::MissingTokenAccount.into()),
        };
        
        // --- Transfer tokens from user to curve ---
        transfers::token_transfer_user(
            &user_token_account.to_account_info(),
            &self.user.to_account_info(),
            &self.curve_token_vault.to_account_info(),
            &self.token_program.to_account_info(),
            tokens_in,
        )?;

        // --- Curve calculates gross SOL ---
        let gross_sol_out = self.bonding_curve.sell_tokens_for_gross_sol(tokens_in)?;

        // --- Calculate fees on gross SOL out ---
        let (project_fee, creator_fee) =
            fees::calculate_fees(gross_sol_out, project_fee_bps, creator_fee_bps)?;
        
        let net_sol_out = gross_sol_out
            .checked_sub(project_fee).ok_or(PumpError::OverflowOrUnderflowOccurred)?
            .checked_sub(creator_fee).ok_or(PumpError::OverflowOrUnderflowOccurred)?;

        require!(net_sol_out >= min_out, PumpError::SlippageExceeded);

        // --- Distribute SOL from bonding curve (program-owned account) ---
        // Move lamports directly since SystemProgram transfer cannot debit an account with data
        transfers::sol_transfer_program_accounts(
            &self.bonding_curve.to_account_info(),
            &self.user.to_account_info(),
            net_sol_out,
        )?;

        if project_fee > 0 {
            transfers::sol_transfer_program_accounts(
                &self.bonding_curve.to_account_info(),
                &self.fee_recipient.to_account_info(),
                project_fee,
            )?;
        }
        
        if creator_fee > 0 {
            transfers::sol_transfer_program_accounts(
                &self.bonding_curve.to_account_info(),
                &self.creator.to_account_info(),
                creator_fee,
            )?;
        }

        emit!(SwapEvent {
            user: self.user.key(),
            direction: 1,
            amount_in: tokens_in,
            amount_out: net_sol_out,
            project_fee,
            creator_fee,
            mint: self.token_mint.key(),
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    fn buy_exact_tokens(
        &mut self,
        tokens_out: u64,
        max_sol_in: u64,
        project_fee_bps: u16,
        creator_fee_bps: u16,
    ) -> Result<()> {
        // Calculate required net SOL for exact tokens
        let net_sol_required = self.bonding_curve.compute_sol_in_for_exact_tokens(tokens_out)?;

        // Calculate fees on net SOL (this is simplified - you might want to iterate to get exact gross)
        let (project_fee, creator_fee) =
            fees::calculate_fees(net_sol_required, project_fee_bps, creator_fee_bps)?;
        
        let gross_sol_in = net_sol_required;

        require!(gross_sol_in <= max_sol_in, PumpError::SlippageExceeded);

        let user_token_account = match &self.user_token_account {
            Some(account) => account,
            None => return Err(PumpError::MissingTokenAccount.into()),
        };

        // --- Transfer gross SOL from user to bonding curve ---
        transfers::sol_transfer_from_user(
            &self.user, 
            &self.bonding_curve.to_account_info(), 
            &self.system_program.to_account_info(), 
            gross_sol_in
        )?;

        // --- Distribute fees from bonding curve (program-owned account) ---
        if project_fee > 0 {
            transfers::sol_transfer_program_accounts(
                &self.user,
                &self.fee_recipient.to_account_info(),
                project_fee,
            )?;
        }
        
        if creator_fee > 0 {
            transfers::sol_transfer_program_accounts(
                &self.user,
                &self.creator.to_account_info(),
                creator_fee,
            )?;
        }

        // --- Execute buy with net SOL ---
        let actual_tokens_out = self.bonding_curve.buy_with_net_sol(net_sol_required)?;
        require!(actual_tokens_out >= tokens_out, PumpError::SlippageExceeded);

        // --- Transfer exact tokens to user ---
        let signer = self.bonding_curve.signer_seeds();
        let signer_seeds: &[&[&[u8]]] = &[&signer];
        
        transfers::token_transfer_with_signer(
            &self.curve_token_vault.to_account_info(),
            &self.bonding_curve.to_account_info(),
            &user_token_account.to_account_info(),
            &self.token_program.to_account_info(),
            signer_seeds,
            tokens_out,
        )?;

        emit!(SwapEvent {
            user: self.user.key(),
            direction: 2,
            amount_in: gross_sol_in,
            amount_out: tokens_out,
            project_fee,
            creator_fee,
            mint: self.token_mint.key(),
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }
}