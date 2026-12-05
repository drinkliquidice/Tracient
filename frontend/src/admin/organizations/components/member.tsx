import { Component, createEffect, createSignal, For, Show } from "solid-js";
import { createStore, reconcile, unwrap } from "solid-js/store";
import { A } from "@solidjs/router";
import {
    AddMemberFormData,
    emptyContact,
    inputBase,
    MemberContactData,
    OrganizationMemberData,
    OrganizationMemberEditForm
} from "@/admin/organizations/functional/types";
import { cleanedContacts, ContactCarousel, contactsAreComplete } from "./contacts";
import { openQrImageTab, qrCodeUrl, QR_SIDE_CM } from "@/admin/organizations/functional/qr";
import { isMemberSignedIn } from "@/functional/attendance";
import { formatLastFirst } from "@/functional/names";
import { formatEasternDate } from "@/functional/time";

const CheckRow: Component<{
    checked: boolean;
    label: string;
    disabled?: boolean;
    danger?: boolean;
    onToggle: () => void;
}> = (props) => (
    <div class="flex items-center gap-3">
        <button
            type="button"
            role="checkbox"
            aria-checked={props.checked}
            class="w-4 h-4 rounded-sm border border-text/35 flex items-center justify-center transition-colors shrink-0"
            classList={{
                'bg-accent border-accent': props.checked,
                'bg-transparent': !props.checked,
            }}
            onClick={props.onToggle}
            disabled={props.disabled}
        >
            {props.checked && (
                <svg class="w-3 h-3 text-text" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            )}
        </button>
        <label
            class="font-mono text-xs tracking-widest uppercase cursor-pointer select-none"
            classList={{
                'text-red-400': props.danger,
                'text-text/80': !props.danger,
            }}
            onClick={props.onToggle}
        >
            {props.label}
        </label>
    </div>
);

const normalizeContacts = (contacts: MemberContactData[]): MemberContactData[] =>
    contacts.map(c => ({
        name: c.name,
        email: c.email,
        contactNumber: c.contactNumber,
        useSms: !!c.useSms,
        useEmail: !!c.useEmail,
    }));

export const MemberModal: Component<{
    member: OrganizationMemberData;
    onClose: () => void;
    onSave: (updated: Pick<OrganizationMemberEditForm, 'contacts' | 'delete_user'>) => Promise<void>;
}> = (props) => {
    const qrUrl = () => qrCodeUrl(props.member.endpoint);

    const seedContacts = (member: OrganizationMemberData): MemberContactData[] =>
        member.contacts.length
            ? normalizeContacts(member.contacts)
            : [emptyContact()];

    const [contacts, setContacts] = createStore<MemberContactData[]>(seedContacts(props.member));
    const [deleteUser, setDeleteUser] = createSignal(false);
    const [saving, setSaving] = createSignal(false);
    const [saveError, setSaveError] = createSignal('');
    const [saveSuccess, setSaveSuccess] = createSignal(false);

    createEffect((prevId?: string) => {
        const id = props.member.id;
        if (prevId !== id) {
            setContacts(reconcile(seedContacts(props.member)));
            setDeleteUser(false);
            setSaveError('');
            setSaveSuccess(false);
        }
        return id;
    });

    // Read contact fields through the store proxy (not unwrap) so edits re-run this check.
    const contactsSnapshot = () =>
        contacts.map(c => ({
            name: c.name,
            email: c.email,
            contactNumber: c.contactNumber,
            useSms: !!c.useSms,
            useEmail: !!c.useEmail,
        }));

    const dirty = () =>
        JSON.stringify(contactsSnapshot()) !== JSON.stringify(seedContacts(props.member)) ||
        deleteUser();

    const handleSave = async () => {
        const cleaned = cleanedContacts(unwrap(contacts));

        if (!contactsAreComplete(cleaned)) {
            setSaveError('Each contact needs a name, email, and number.');
            return;
        }
        if (cleaned.some(c => c.useSms && !c.contactNumber)) {
            setSaveError('Contacts with SMS enabled need a phone number.');
            return;
        }
        if (cleaned.some(c => c.useEmail && !c.email)) {
            setSaveError('Contacts with email enabled need an email address.');
            return;
        }

        setSaving(true);
        setSaveError('');
        setSaveSuccess(false);
        try {
            await props.onSave({
                contacts: cleaned,
                delete_user: deleteUser(),
            });
            if (!deleteUser()) {
                setContacts(reconcile(cleaned.length ? cleaned : [emptyContact()]));
            }
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2500);
        } catch (e: any) {
            setSaveError(e?.message ?? 'Failed to save.');
        } finally {
            setSaving(false);
        }
    };

    const handleBackdrop = (e: MouseEvent) => {
        if ((e.target as HTMLElement).dataset.backdrop) props.onClose();
    };

    return (
        <div
            class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            data-backdrop="true"
            onClick={handleBackdrop}
        >
            <div class="flex flex-col gap-0 bg-surface border border-text/20 rounded-sm shadow-2xl w-full max-w-240">

                <div class="flex items-center justify-between px-7 py-5 border-b border-text/15">
                    <span class="font-mono font-bold text-sm tracking-widest text-text uppercase">
                        {formatLastFirst(props.member.name)}
                    </span>
                    <div class="flex items-center gap-4">
                        <A
                            href={`/admin/history/${props.member.id}`}
                            class="font-mono font-semibold text-xs tracking-widest text-blue-300 hover:text-text transition-colors uppercase"
                        >
                            History
                        </A>
                        <button
                            class="font-mono text-xs tracking-widest text-text/75 hover:text-text transition-colors uppercase"
                            onClick={props.onClose}
                        >
                            Close
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-0">

                    <div class="flex flex-col items-center gap-4 px-7 py-7 border-r border-text/15">
                        <div class="p-3 bg-white rounded-sm">
                            <img
                                src={qrUrl()}
                                alt={`QR code for ${formatLastFirst(props.member.name)}`}
                                class="block"
                                style={{ width: `${QR_SIDE_CM}cm`, height: `${QR_SIDE_CM}cm` }}
                            />
                        </div>
                        <span class="font-mono text-xs text-text/70 tracking-wide break-all text-center">
                            {props.member.endpoint}
                        </span>
                        <button
                            type="button"
                            class="w-full py-2.5 bg-accent text-text font-mono text-xs tracking-widest uppercase rounded-sm hover:bg-accent/85 active:scale-[0.98] transition-all duration-150 text-center"
                            onClick={() => openQrImageTab(props.member.endpoint, formatLastFirst(props.member.name))}
                        >
                            Download PNG
                        </button>
                    </div>

                    <div class="flex flex-col gap-3 px-7 py-7 border-r border-text/15">
                        <div class="flex items-center justify-between">
                            <span class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Checked Out</span>
                            <span class="font-mono text-xs text-text/75">
                                {props.member.assets.length}
                            </span>
                        </div>

                        <div class="flex-1 overflow-y-auto min-h-0 max-h-72 flex flex-col gap-1.5 px-1 py-1">
                            <Show
                                when={props.member.assets.length > 0}
                                fallback={
                                    <div class="flex flex-1 items-center justify-center py-10">
                                        <span class="font-mono text-xs text-text/65 tracking-widest uppercase">
                                            No assets
                                        </span>
                                    </div>
                                }
                            >
                                <For each={props.member.assets}>
                                    {(assetName) => (
                                        <div class="flex items-center gap-3 px-3 py-2.5 border border-text/20 rounded-sm bg-bg/60">
                                            <div class="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                                            <span class="font-mono text-xs text-text tracking-wide truncate">
                                                {assetName}
                                            </span>
                                        </div>
                                    )}
                                </For>
                            </Show>
                        </div>
                    </div>

                    <div class="flex flex-col gap-4 px-7 py-7 min-w-0">
                        <ContactCarousel
                            contacts={contacts}
                            setContacts={setContacts}
                            disabled={saving()}
                        />

                        <CheckRow
                            checked={deleteUser()}
                            label="Delete User"
                            danger
                            disabled={saving()}
                            onToggle={() => setDeleteUser(v => !v)}
                        />

                        {saveError() && (
                            <p class="font-mono text-xs text-red-400/80 tracking-wide">{saveError()}</p>
                        )}
                        {saveSuccess() && (
                            <p class="font-mono text-xs text-accent/80 tracking-wide">Saved successfully.</p>
                        )}

                        <button
                            class="mt-auto w-full py-2.5 bg-accent text-text font-mono text-xs tracking-widest uppercase rounded-sm hover:bg-accent/85 active:scale-[0.98] transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            onClick={handleSave}
                            disabled={saving() || !dirty()}
                        >
                            {saving()
                                ? <span class="w-3.5 h-3.5 border-2 border-text/20 border-t-text rounded-full animate-spin" />
                                : 'Save Changes'
                            }
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const MemberCard: Component<{ member: OrganizationMemberData; onClick: () => void }> = (props) => {
    const latestActivity = (): { date: Date; label: 'In' | 'Out' } | null => {
        const { signInTime, signOutTime } = props.member;
        if (!signInTime && !signOutTime) return null;
        if (signInTime && !signOutTime) return { date: new Date(signInTime), label: 'In' };
        if (!signInTime && signOutTime) return { date: new Date(signOutTime), label: 'Out' };
        const i = new Date(signInTime!);
        const o = new Date(signOutTime!);
        return i >= o ? { date: i, label: 'In' } : { date: o, label: 'Out' };
    };

    const formatDate = (date: Date) => formatEasternDate(date);

    const isOnline = () => isMemberSignedIn(props.member);

    return (
        <div
            class="flex items-center justify-between px-4 py-3 mx-1 bg-surface border border-text/20 rounded-sm hover:border-accent/60 hover:bg-accent/10 transition-all duration-150 group cursor-pointer"
            onClick={props.onClick}
        >
            <span class="font-mono text-sm tracking-wide text-text group-hover:text-text transition-colors">
                {formatLastFirst(props.member.name)}
            </span>
            <div class="flex items-center gap-2">
                {latestActivity()
                    ? (
                        <>
                            <span class="font-mono text-xs font-semibold text-text/75 tracking-widest uppercase">
                                {latestActivity()!.label}
                            </span>
                            <span class="font-mono text-xs text-text/80 tracking-wide">
                                {formatDate(latestActivity()!.date)}
                            </span>
                        </>
                    )
                    : (
                        <span class="font-mono text-xs text-text/70 tracking-wide">Never</span>
                    )
                }
                <div
                    class="w-1.5 h-1.5 rounded-full"
                    classList={{
                        'bg-accent': isOnline(),
                        'bg-text/35': !isOnline(),
                    }}
                    title={isOnline() ? 'Online' : 'Offline'}
                />
            </div>
        </div>
    );
};

export const AddMemberForm: Component<{ orgId: string; onAdd: (data: AddMemberFormData) => Promise<void> }> = (props) => {
    const [name, setName] = createSignal('');
    const [contacts, setContacts] = createStore<MemberContactData[]>([emptyContact()]);
    const [loading, setLoading] = createSignal(false);
    const [error, setError] = createSignal('');
    const [success, setSuccess] = createSignal(false);

    const handleSubmit = async () => {
        const cleaned = cleanedContacts(unwrap(contacts));
        if (!name().trim()) {
            setError('Member name is required.');
            return;
        }
        if (!contactsAreComplete(cleaned)) {
            setError('Each contact needs a name, email, and number.');
            return;
        }
        if (cleaned.some(c => c.useSms && !c.contactNumber)) {
            setError('Contacts with SMS enabled need a phone number.');
            return;
        }
        if (cleaned.some(c => c.useEmail && !c.email)) {
            setError('Contacts with email enabled need an email address.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess(false);
        try {
            await props.onAdd({
                name: name().trim(),
                orgId: props.orgId,
                contacts: cleaned,
            });
            setName('');
            setContacts(reconcile([emptyContact()]));
            setSuccess(true);
            setTimeout(() => setSuccess(false), 2500);
        } catch (e: any) {
            setError(e?.message ?? 'Failed to add member.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div class="flex flex-col gap-3 mx-3 py-2">
            <div class="flex flex-col gap-1">
                <label class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Name</label>
                <input
                    class={inputBase}
                    placeholder="Jane Doe"
                    value={name()}
                    onInput={e => setName(e.currentTarget.value)}
                    disabled={loading()}
                />
            </div>

            <ContactCarousel
                contacts={contacts}
                setContacts={setContacts}
                disabled={loading()}
            />

            {error() && (
                <p class="font-mono text-xs text-red-400/80 tracking-wide">{error()}</p>
            )}
            {success() && (
                <p class="font-mono text-xs text-accent/80 tracking-wide">Member added successfully.</p>
            )}

            <button
                class="mt-1 w-full py-3 bg-accent text-text font-mono text-sm tracking-widest uppercase rounded-sm hover:bg-accent/85 active:scale-[0.98] transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                onClick={handleSubmit}
                disabled={loading()}
            >
                {loading()
                    ? <span class="w-4 h-4 border-2 border-text/20 border-t-text rounded-full animate-spin" />
                    : 'Add Member'
                }
            </button>
        </div>
    );
};
