use anchor_lang::prelude::*;

/// Event emitted when a swap occurs
#[event]
pub struct SwapEvent {
    pub user: Pubkey,       // User performing the swap
    pub direction: u8,      // 0 = buy, 1 = sell, 2 = buy_exact_tokens
    pub amount_in: u64,     // SOL sent or tokens sent by user
    pub amount_out: u64,    // Tokens received (buy) or SOL received (sell)
    pub project_fee: u64,   // Fee sent to project
    pub creator_fee: u64,   // Fee sent to creator
    pub mint: Pubkey,       // Token mint involved
    pub timestamp: i64,     // Unix timestamp of swap
}
