// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ReportRegistry
 * @notice Stores an immutable SHA-256 hash for each campaign report.
 *
 * The hash proves that the content of a report has not been altered
 * since it was recorded here. It does not attest that any metric
 * reflects genuine human engagement.
 *
 * Only the contract owner (the deployer key) can write records.
 * Anyone can read them.
 */
contract ReportRegistry is Ownable {
    // -------------------------------------------------------------------------
    // Types
    // -------------------------------------------------------------------------

    struct Record {
        /// @notice SHA-256 hash of the canonical report JSON (as bytes32).
        bytes32 reportHash;
        /// @notice Block timestamp when the hash was recorded (Unix seconds).
        uint256 timestamp;
        /// @notice Address that called record() — the owner's deployer wallet.
        address recorder;
    }

    // -------------------------------------------------------------------------
    // State
    // -------------------------------------------------------------------------

    /// @dev campaignId → Record. A zero Record means no entry exists.
    mapping(string => Record) private _records;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    /**
     * @notice Emitted every time a new hash is successfully recorded.
     * @param campaignId Off-chain campaign UUID.
     * @param reportHash SHA-256 hash of the report JSON.
     * @param timestamp  Block timestamp of the recording transaction.
     * @param recorder   Address that submitted the transaction.
     */
    event HashRecorded(
        string indexed campaignId,
        bytes32 indexed reportHash,
        uint256 timestamp,
        address indexed recorder
    );

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------

    /// @notice Thrown when a campaign ID already has a record.
    error AlreadyRecorded(string campaignId);

    /// @notice Thrown when campaignId or reportHash is empty / zero.
    error InvalidInput();

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    constructor() Ownable(msg.sender) {}

    // -------------------------------------------------------------------------
    // Write
    // -------------------------------------------------------------------------

    /**
     * @notice Record the SHA-256 hash of a finalized campaign report.
     *
     * Requirements:
     * - Caller must be the contract owner.
     * - `campaignId` must be a non-empty string.
     * - `reportHash` must be non-zero.
     * - No record may already exist for `campaignId` (reports are immutable).
     *
     * @param campaignId  Off-chain campaign UUID (arbitrary string, ≤ 64 bytes recommended).
     * @param reportHash  SHA-256 hash of the canonical report JSON encoded as bytes32.
     */
    function record(string calldata campaignId, bytes32 reportHash) external onlyOwner {
        if (bytes(campaignId).length == 0 || reportHash == bytes32(0)) {
            revert InvalidInput();
        }
        if (_records[campaignId].timestamp != 0) {
            revert AlreadyRecorded(campaignId);
        }

        _records[campaignId] = Record({
            reportHash: reportHash,
            timestamp: block.timestamp,
            recorder: msg.sender
        });

        emit HashRecorded(campaignId, reportHash, block.timestamp, msg.sender);
    }

    // -------------------------------------------------------------------------
    // Read
    // -------------------------------------------------------------------------

    /**
     * @notice Retrieve the stored record for a campaign.
     *
     * Returns a zero-value struct `(bytes32(0), 0, address(0))` when no
     * record exists for `campaignId`. Callers should check `timestamp != 0`
     * to distinguish a recorded entry from an unknown campaign.
     *
     * @param campaignId  The campaign UUID to look up.
     * @return reportHash SHA-256 hash stored at finalization time.
     * @return timestamp  Unix timestamp of the recording block.
     * @return recorder   Address that submitted the record transaction.
     */
    function getRecord(string calldata campaignId)
        external
        view
        returns (
            bytes32 reportHash,
            uint256 timestamp,
            address recorder
        )
    {
        Record storage r = _records[campaignId];
        return (r.reportHash, r.timestamp, r.recorder);
    }
}
