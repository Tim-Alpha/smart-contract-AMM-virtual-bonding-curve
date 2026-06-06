use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    program::{invoke, invoke_signed},
    system_instruction::transfer,
};
use anchor_spl::token::{self, Transfer};
use crate::error::PumpError;

/// Transfer SOL from a user (signer) to another account
pub fn sol_transfer_from_user<'info>(
    signer: &Signer<'info>,
    destination: &AccountInfo<'info>,
    _system_program: &AccountInfo<'info>,
    amount: u64,
) -> Result<()> {
    let ix = transfer(signer.key, destination.key, amount);
    invoke(
        &ix,
        &[
            signer.to_account_info(),
            destination.to_account_info(),
        ],
    )?;
    Ok(())
}

/// Transfer SOL from a PDA using seeds
pub fn sol_transfer_with_signer<'info>(
    source: &AccountInfo<'info>,
    destination: &AccountInfo<'info>,
    _system_program: &AccountInfo<'info>,
    signer_seeds: &[&[&[u8]]],
    amount: u64,
) -> Result<()> {
    let ix = transfer(source.key, destination.key, amount);
    invoke_signed(
        &ix,
        &[
            source.to_account_info(),
            destination.to_account_info(),
        ],
        signer_seeds,
    )?;
    Ok(())
}

/// Transfer SPL tokens from a user to another account
pub fn token_transfer_user<'info>(
    from: &AccountInfo<'info>,
    authority: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    token_program: &AccountInfo<'info>,
    amount: u64,
) -> Result<()> {
    let cpi_ctx = CpiContext::new(
        token_program.to_account_info(),
        Transfer {
            from: from.to_account_info(),
            to: to.to_account_info(),
            authority: authority.to_account_info(),
        },
    );
    token::transfer(cpi_ctx, amount)?;
    Ok(())
}

/// Transfer SPL tokens from a PDA using signer seeds
pub fn token_transfer_with_signer<'info>(
    from: &AccountInfo<'info>,
    authority: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    token_program: &AccountInfo<'info>,
    signer_seeds: &[&[&[u8]]],
    amount: u64,
) -> Result<()> {
    let cpi_ctx = CpiContext::new_with_signer(
        token_program.to_account_info(),
        Transfer {
            from: from.to_account_info(),
            to: to.to_account_info(),
            authority: authority.to_account_info(),
        },
        signer_seeds,
    );
    token::transfer(cpi_ctx, amount)?;
    Ok(())
}

/// Transfer SOL between program accounts directly (no CPI)
pub fn sol_transfer_program_accounts<'info>(
    from: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    amount: u64,
) -> Result<()> {
    require!(from.lamports() >= amount, PumpError::InsufficientSolBalance);

    **from.try_borrow_mut_lamports()? = from
        .lamports()
        .checked_sub(amount)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?;
        
    **to.try_borrow_mut_lamports()? = to
        .lamports()
        .checked_add(amount)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?;
    Ok(())
}