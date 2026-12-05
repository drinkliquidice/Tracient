"""Per-member attendance and borrow history (separate memberRecords collection)."""

from __future__ import annotations

import logging
from datetime import datetime
from http import HTTPStatus

from beanie import PydanticObjectId
from fastapi import HTTPException

from src.admin.datadef import AdminUser
from src.organizations.interface import require_org
from src.users.attendance import is_signed_in, settle_day_rollover
from src.users.datadef import (
    AttendanceRecord,
    BorrowedAssetRecord,
    MemberRecord,
    MemberUser,
)
from utils import APIResponseModel, EasternDateTime

logger = logging.getLogger(__name__)

HISTORY_PREVIEW_LIMIT = 5


class AttendanceHistoryItem(APIResponseModel):
    sign_in_time: EasternDateTime
    sign_out_time: EasternDateTime | None = None


class BorrowHistoryItem(APIResponseModel):
    asset_id: str
    asset_name: str
    check_out_time: EasternDateTime
    check_in_time: EasternDateTime | None = None


class MemberHistoryData(APIResponseModel):
    member_id: str
    name: str
    currently_in_center: bool
    last_sign_in: EasternDateTime | None = None
    last_sign_out: EasternDateTime | None = None
    attendance: list[AttendanceHistoryItem]
    borrowed_assets: list[BorrowHistoryItem]


async def get_or_create_member_record(member: MemberUser) -> MemberRecord:
    record = await MemberRecord.find_one(MemberRecord.member_id == member.id)
    if record is None:
        record = MemberRecord.assemble(member.id, member.name)
        await record.insert()
        return record
    if record.name != member.name:
        record.name = member.name
        await record.save()
    return record


async def ensure_member_record(member: MemberUser) -> MemberRecord:
    """Create an empty history doc for a newly added member."""
    return await get_or_create_member_record(member)


async def delete_member_record(member_id: PydanticObjectId | str) -> None:
    oid = member_id if isinstance(member_id, PydanticObjectId) else PydanticObjectId(member_id)
    record = await MemberRecord.find_one(MemberRecord.member_id == oid)
    if record is not None:
        await record.delete()


async def record_attendance_sign_in(member: MemberUser, at: datetime) -> None:
    try:
        record = await get_or_create_member_record(member)
        record.attendance.append(AttendanceRecord(sign_in_time=at, sign_out_time=None))
        await record.save()
    except Exception:
        logger.error("Failed to record sign-in history for member %s", member.id, exc_info=True)


async def record_attendance_sign_out(member: MemberUser, at: datetime) -> None:
    try:
        record = await get_or_create_member_record(member)
        for entry in reversed(record.attendance):
            if entry.sign_out_time is None:
                entry.sign_out_time = at
                await record.save()
                return
        # No open visit (e.g. legacy data) — close using the member's current sign-in.
        sign_in = member.sign_in_time or at
        record.attendance.append(AttendanceRecord(sign_in_time=sign_in, sign_out_time=at))
        await record.save()
    except Exception:
        logger.error("Failed to record sign-out history for member %s", member.id, exc_info=True)


async def record_asset_check_out(
    member: MemberUser,
    *,
    asset_id: PydanticObjectId,
    asset_name: str,
    at: datetime,
) -> None:
    try:
        record = await get_or_create_member_record(member)
        record.borrowed_assets.append(
            BorrowedAssetRecord(
                asset_id=asset_id,
                asset_name=asset_name,
                check_out_time=at,
                check_in_time=None,
            )
        )
        await record.save()
    except Exception:
        logger.error(
            "Failed to record check-out history for member %s asset %s",
            member.id,
            asset_id,
            exc_info=True,
        )


async def record_asset_check_in(
    member: MemberUser,
    *,
    asset_id: PydanticObjectId,
    at: datetime,
) -> None:
    try:
        record = await get_or_create_member_record(member)
        for entry in reversed(record.borrowed_assets):
            if entry.asset_id == asset_id and entry.check_in_time is None:
                entry.check_in_time = at
                await record.save()
                return
        logger.warning(
            "Check-in history for member %s asset %s had no open borrow record",
            member.id,
            asset_id,
        )
    except Exception:
        logger.error(
            "Failed to record check-in history for member %s asset %s",
            member.id,
            asset_id,
            exc_info=True,
        )


def _last_n_reversed(items: list, n: int = HISTORY_PREVIEW_LIMIT) -> list:
    if not items:
        return []
    return list(reversed(items[-n:]))


async def get_member_history(user: AdminUser, member_id: str) -> MemberHistoryData:
    org = await require_org(user)
    try:
        oid = PydanticObjectId(member_id)
    except Exception as e:
        raise HTTPException(HTTPStatus.BAD_REQUEST, detail="Invalid member id") from e

    if oid not in list(org.members or []):
        raise HTTPException(HTTPStatus.NOT_FOUND, detail="Member not found in organization")

    member = await MemberUser.get(oid)
    if member is None:
        raise HTTPException(HTTPStatus.NOT_FOUND, detail="Member not found")

    await settle_day_rollover([member])

    record = await get_or_create_member_record(member)
    attendance_items = [
        AttendanceHistoryItem(
            sign_in_time=entry.sign_in_time,
            sign_out_time=entry.sign_out_time,
        )
        for entry in _last_n_reversed(record.attendance)
    ]
    borrow_items = [
        BorrowHistoryItem(
            asset_id=str(entry.asset_id),
            asset_name=entry.asset_name or "Unknown",
            check_out_time=entry.check_out_time,
            check_in_time=entry.check_in_time,
        )
        for entry in _last_n_reversed(record.borrowed_assets)
    ]

    return MemberHistoryData(
        member_id=str(member.id),
        name=member.name,
        currently_in_center=is_signed_in(member),
        last_sign_in=member.sign_in_time,
        last_sign_out=member.sign_out_time,
        attendance=attendance_items,
        borrowed_assets=borrow_items,
    )
