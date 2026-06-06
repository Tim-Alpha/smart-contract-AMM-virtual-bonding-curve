use anchor_lang::prelude::*;
use crate::error::PumpError;
use crate::constants::BPS_DENOMINATOR;

pub fn calculate_fees(amount: u64, project_bps: u16, creator_bps: u16) -> Result<(u64, u64)> {
    let project_fee = amount
        .checked_mul(project_bps as u64)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?
        .checked_div(BPS_DENOMINATOR as u64)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?;

    let creator_fee = amount
        .checked_mul(creator_bps as u64)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?
        .checked_div(BPS_DENOMINATOR as u64)
        .ok_or(PumpError::OverflowOrUnderflowOccurred)?;

    Ok((project_fee, creator_fee))
}
