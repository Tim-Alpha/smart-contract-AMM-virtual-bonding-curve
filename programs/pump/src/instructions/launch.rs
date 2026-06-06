use crate::constants::*;
use crate::{
    error::PumpError,
    states::{BondingCurve, Config},
    utils::pause::check_not_paused,
};
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_lang::{prelude::*, system_program};
use anchor_spl::{
    associated_token::{self, AssociatedToken},
    metadata::{self, mpl_token_metadata::types::DataV2, Metadata},
    token::{self, spl_token::instruction::AuthorityType, Mint, Token, TokenAccount},
};

#[event]
pub struct TokenCreated {
    pub token_mint: Pubkey,
    pub token_metadata_uri: String,
    pub creator: Pubkey,
    pub timestamp: i64,
}

#[derive(Accounts)]
pub struct Launch<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        seeds = [Config::SEED_PREFIX.as_bytes()],
        bump,
    )]
    pub global_config: Box<Account<'info, Config>>,

    #[account(
        init,
        payer = creator,
        mint::decimals = global_config.token_decimals,
        mint::authority = global_config.key(),
    )]
    pub token_mint: Box<Account<'info, Mint>>,

    #[account(
        init,
        payer = creator,
        space = 8 + BondingCurve::LEN,
        seeds = [BondingCurve::SEED_PREFIX.as_bytes(), token_mint.key().as_ref()],
        bump
    )]
    pub bonding_curve: Box<Account<'info, BondingCurve>>,

    #[account(
        init,
        payer = creator,
        associated_token::mint = token_mint,
        associated_token::authority = bonding_curve
    )]
    pub curve_token_account: Box<Account<'info, TokenAccount>>,

    /// CHECK: initialized by token metadata program
    #[account(mut)]
    pub token_metadata_account: UncheckedAccount<'info>,

    #[account(address = token::ID)]
    pub token_program: Program<'info, Token>,

    #[account(address = associated_token::ID)]
    pub associated_token_program: Program<'info, AssociatedToken>,

    #[account(address = metadata::ID)]
    pub metadata_program: Program<'info, Metadata>,

    #[account(address = system_program::ID)]
    pub system_program: Program<'info, System>,

    #[account(address = Rent::id())]
    pub rent: Sysvar<'info, Rent>,
}

impl<'info> Launch<'info> {
    pub fn process(
        &mut self,
        name: String,
        symbol: String,
        uri: String,
        creator_fee: Option<u16>,
        bump_config: u8,
        bump_curve: u8,
    ) -> Result<()> {
        // ---------------------------
        // 1. Pause check
        // ---------------------------
        check_not_paused(&self.global_config)?;

        // ---------------------------
        // 2. Validate metadata PDA
        // ---------------------------
        let (expected_metadata_pda, _) = Pubkey::find_program_address(
            &[
                b"metadata",
                metadata::ID.as_ref(),
                self.token_mint.key().as_ref(),
            ],
            &metadata::ID,
        );
        require!(
            self.token_metadata_account.key() == expected_metadata_pda,
            PumpError::IncorrectValue
        );

        let bonding_curve = &mut self.bonding_curve;
        let global_config = &self.global_config;

        // ---------------------------
        // 3. Calculate fees safely
        // ---------------------------
        let project_fee_percent: u64 = (global_config.project_fee_bps as u128)
            .checked_mul(100) // scale to percentage
            .ok_or(PumpError::OverflowOrUnderflowOccurred)?
            .checked_div(BPS_DENOMINATOR as u128)
            .ok_or(PumpError::OverflowOrUnderflowOccurred)?
            .try_into()
            .map_err(|_| PumpError::OverflowOrUnderflowOccurred)?;

        // Validate creator fee if provided
        let creator_fee_final: u16 = if let Some(fee) = creator_fee {
            require!(fee <= 450, PumpError::CreatorFeeTooHigh);
            fee.try_into().map_err(|_| PumpError::CreatorFeeTooHigh)?
        } else {
            (450u64.saturating_sub(project_fee_percent))
                .try_into()
                .map_err(|_| PumpError::CreatorFeeTooHigh)?
        };

        // ---------------------------
        // 4. Initialize bonding curve with mint
        // ---------------------------
        bonding_curve.initialize(
            self.token_mint.key(), // Pass the mint key
            global_config.virtual_token_reserve,
            global_config.virtual_token_reserve,
            creator_fee_final as u16,
            *self.creator.key,
            global_config.virtual_sol_reserve,
            global_config.virtual_token_reserve,
            0,                                   // initial real SOL
            global_config.virtual_token_reserve, // initial real tokens
            bump_curve, // Use the curve bump, not config bump
        )?;

        // ---------------------------
        // 5. Prepare PDA signer seeds for global config
        // ---------------------------
        let signer_seeds: &[&[&[u8]]] = &[&[Config::SEED_PREFIX.as_bytes(), &[bump_config]]];

        // ---------------------------
        // 6. Mint tokens to bonding curve account
        // ---------------------------
        token::mint_to(
            CpiContext::new_with_signer(
                self.token_program.to_account_info(),
                token::MintTo {
                    mint: self.token_mint.to_account_info(),
                    to: self.curve_token_account.to_account_info(),
                    authority: global_config.to_account_info(),
                },
                signer_seeds,
            ),
            global_config.virtual_token_reserve,
        )?;

        // ---------------------------
        // 7. Create metadata
        // ---------------------------
        metadata::create_metadata_accounts_v3(
            CpiContext::new_with_signer(
                self.metadata_program.to_account_info(),
                metadata::CreateMetadataAccountsV3 {
                    metadata: self.token_metadata_account.to_account_info(),
                    mint: self.token_mint.to_account_info(),
                    mint_authority: global_config.to_account_info(),
                    payer: self.creator.to_account_info(),
                    update_authority: global_config.to_account_info(),
                    system_program: self.system_program.to_account_info(),
                    rent: self.rent.to_account_info(),
                },
                signer_seeds,
            ),
            DataV2 {
                name: name.clone(),
                symbol: symbol.clone(),
                uri: uri.clone(),
                seller_fee_basis_points: creator_fee_final as u16,
                creators: None,
                collection: None,
                uses: None,
            },
            false,
            true,
            None,
        )?;

        // ---------------------------
        // 8. Revoke mint authority
        // ---------------------------
        token::set_authority(
            CpiContext::new_with_signer(
                self.token_program.to_account_info(),
                token::SetAuthority {
                    current_authority: global_config.to_account_info(),
                    account_or_mint: self.token_mint.to_account_info(),
                },
                signer_seeds,
            ),
            AuthorityType::MintTokens,
            None,
        )?;

        // ---------------------------
        // 9. Emit token created event
        // ---------------------------
        emit!(TokenCreated {
            token_mint: self.token_mint.key(),
            token_metadata_uri: uri.clone(),
            creator: self.creator.key(),
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }
}