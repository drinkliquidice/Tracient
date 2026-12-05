from __future__ import annotations
from http import HTTPStatus
import logging
logger = logging.getLogger(__name__)

from fastapi import HTTPException

from utils import APIRequestModel
from src.users.datadef import MemberUser, ContactSubDocument
from src.users.history import ensure_member_record
from src.organizations.datadef import OrganizationDocument
from src.organizations.interface import OrganizationMemberData, member_to_interface


def _normalize_name(value: str) -> str:
    """Underscores stand in for spaces within multi-part names (same as CSV import)."""
    return value.replace("_", " ").strip()


class ContactInput(APIRequestModel):
    name: str
    email: str = ""
    contact_number: str
    use_sms: bool = False
    use_email: bool = False


class NewMemberForm(APIRequestModel):
    org_id: str
    name: str
    contacts: list[ContactInput]
    use_sms: bool = False
    use_email: bool = False

    def create_document(self) -> MemberUser:
        contacts = [
            ContactSubDocument(
                name=_normalize_name(c.name),
                email=c.email.strip(),
                contact_number=c.contact_number.strip(),
                use_sms=c.use_sms,
                use_email=c.use_email,
            )
            for c in self.contacts
            if c.name.strip() or c.email.strip() or c.contact_number.strip()
        ]
        member_sms = self.use_sms or any(c.use_sms for c in contacts)
        member_email = self.use_email or any(c.use_email for c in contacts)
        return MemberUser.assemble(
            name=_normalize_name(self.name),
            contacts=contacts,
            use_sms=member_sms,
            use_email=member_email,
        )


async def create_new_member(form: NewMemberForm) -> OrganizationMemberData:
    if not _normalize_name(form.name):
        raise HTTPException(HTTPStatus.BAD_REQUEST, detail="Member name is required")
    if not form.contacts:
        raise HTTPException(HTTPStatus.BAD_REQUEST, detail="At least one contact is required")

    member_doc = form.create_document()
    if not member_doc.contacts:
        raise HTTPException(HTTPStatus.BAD_REQUEST, detail="At least one contact is required")
    try:
        await member_doc.insert()
    except Exception as e:
        logger.error(f"Failed to insert member: {e}", exc_info=True)
        raise HTTPException(HTTPStatus.INTERNAL_SERVER_ERROR, detail="Failed to create new member")

    try:
        org = await OrganizationDocument.get(form.org_id)
        if org is None:
            await member_doc.delete()
            raise HTTPException(HTTPStatus.NOT_FOUND, detail="Organization not found")
        await org.update({"$push": {"members": member_doc.id}})
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to add member to org: {e}", exc_info=True)
        await member_doc.delete()
        raise HTTPException(HTTPStatus.INTERNAL_SERVER_ERROR, detail="Failed to add member to organization")

    try:
        await ensure_member_record(member_doc)
    except Exception as e:
        logger.error(f"Failed to create member history record: {e}", exc_info=True)

    return await member_to_interface(member_doc)
