export interface MemberContactData {
    name: string
    email: string
    contactNumber: string
    useSms: boolean
    useEmail: boolean
}

export interface OrganizationMemberData {
    id: string
    name: string
    contacts: MemberContactData[]
    useSms: boolean
    useEmail: boolean
    signInTime: Date | null
    signOutTime: Date | null
    lastSignIn: Date | null
    endpoint: string
    assets: string[]
}

export interface OrganizationAssetCopyData {
    id: string
    name: string
    endpoint: string
    checkOutTime: Date | null
    checkInTime: Date | null
    checkedOut: boolean
    borrowedByMemberId?: string | null
    borrowedByMemberName?: string | null
}

export interface OrganizationAssetData {
    id: string
    name: string
    assetCode: string
    totalQuantity: number
    currentQuantity: number
    endpoint: string
    checkOutTime: Date | null
    checkInTime: Date | null
    checkedOut: boolean
    copies: OrganizationAssetCopyData[]
}

export interface OrganizationInterfaceData {
    name: string
    id: string
    users: OrganizationMemberData[]
    assets: OrganizationAssetData[]
}

export interface OrganizationMetaData {
    id: string
    name: string
}

export interface PaginatedMembersData {
    items: OrganizationMemberData[]
    total: number
    page: number
    limit: number
    inCenterCount: number
}

export interface PaginatedAssetsData {
    items: OrganizationAssetData[]
    total: number
    page: number
    limit: number
}

export interface AddMemberFormData {
    name: string;
    orgId: string;
    contacts: MemberContactData[];
}

export interface AddAssetFormData {
    name: string;
    orgId: string;
    assetCode: string;
    totalQuantity: number;
}

export interface OrganizationMemberEditForm {
    orgId: string
    id: string
    name: string
    contacts: MemberContactData[]
    signInTime: Date | null
    signOutTime: Date | null
    lastSignIn: Date | null
    endpoint: string
    delete_user: boolean
}

export interface OrganizationAssetEditForm {
    orgId: string
    id: string
    name: string
    assetCode: string
    totalQuantity: number
    deleteAsset: boolean
}

export interface SignInResponse {
    member: string;
    action: string;
    timestamp: string;
    signInTime?: string | null;
    signOutTime?: string | null;
    lastSignIn?: string | null;
}

export interface AttendanceHistoryItem {
    signInTime: string;
    signOutTime: string | null;
}

export interface BorrowHistoryItem {
    assetId: string;
    assetName: string;
    checkOutTime: string;
    checkInTime: string | null;
}

export interface MemberHistoryData {
    memberId: string;
    name: string;
    currentlyInCenter: boolean;
    lastSignIn: string | null;
    lastSignOut: string | null;
    attendance: AttendanceHistoryItem[];
    borrowedAssets: BorrowHistoryItem[];
}

export const emptyContact = (): MemberContactData => ({
    name: '',
    email: '',
    contactNumber: '',
    useSms: false,
    useEmail: false,
});

export const inputBase = `
	w-full bg-bg/70 border border-text/25 rounded-sm px-6 py-7
	text-text outline-none
	transition-all duration-150
	disabled:opacity-45 disabled:cursor-not-allowed
	focus:border-accent
`;
