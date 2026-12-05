import { Component, For, Show, createEffect, createSignal } from "solid-js";
import {
    inputBase,
    AddAssetFormData,
    OrganizationAssetCopyData,
    OrganizationAssetData,
    OrganizationAssetEditForm
} from "@/admin/organizations/functional/types";
import { openQrImageTab, openAssetQrSheet, qrCodeUrl } from "@/admin/organizations/functional/qr";
import { formatAssetQrLabel } from "@/functional/assetCodes";
import { formatLastFirst } from "@/functional/names";
import { formatEasternDate } from "@/functional/time";

const formatDate = (date: Date | string | null) => {
    if (!date) return '—';
    const formatted = formatEasternDate(date);
    return formatted || '—';
};

const CopyRow: Component<{
    copy: OrganizationAssetCopyData;
    index: number;
    assetCode: string;
    copyCount: number;
    checkingIn?: boolean;
    onCheckIn?: () => void;
}> = (props) => {
    const qrPayload = () => props.copy.endpoint || props.copy.id;
    const qrUrl = () => qrCodeUrl(qrPayload(), 200);
    const label = () => formatAssetQrLabel(props.assetCode, {
        copyIndex: props.index,
        copyCount: props.copyCount,
    });

    return (
        <div class="flex items-center gap-4 px-3 py-3 border border-text/20 rounded-sm bg-bg/60">
            <div class="p-1.5 bg-white rounded-sm shrink-0">
                <img
                    src={qrUrl()}
                    alt={`QR code for ${label()}`}
                    class="block w-16 h-16"
                />
            </div>
            <div class="flex flex-col gap-1 min-w-0 flex-1">
                <div class="flex items-center gap-2">
                    <span class="font-mono text-sm text-text tracking-wide">{label()}</span>
                    <span
                        class="font-mono text-[10px] font-semibold tracking-widest uppercase px-1.5 py-0.5 rounded-sm border"
                        classList={{
                            'text-blue-300 border-accent/50 bg-accent/15': props.copy.checkedOut,
                            'text-text/75 border-text/25': !props.copy.checkedOut,
                        }}
                    >
                        {props.copy.checkedOut ? 'Out' : 'In'}
                    </span>
                </div>
                <span class="font-mono text-[10px] text-text/70 tracking-wide truncate">
                    {qrPayload()}
                </span>
                <div class="flex gap-3 font-mono text-[10px] text-text/75 tracking-wide">
                    <span>Out {formatDate(props.copy.checkOutTime)}</span>
                    <span>In {formatDate(props.copy.checkInTime)}</span>
                </div>
                <Show when={props.copy.checkedOut && props.copy.borrowedByMemberName}>
                    <span class="font-mono text-[10px] text-text/80 tracking-wide truncate">
                        With {formatLastFirst(props.copy.borrowedByMemberName!)}
                    </span>
                </Show>
            </div>
            <div class="flex flex-col gap-1.5 shrink-0">
                <Show when={props.copy.checkedOut && props.onCheckIn}>
                    <button
                        type="button"
                        class="px-2.5 py-1.5 border border-sky-400/60 rounded-sm font-mono font-semibold text-[10px] tracking-widest uppercase text-sky-300 hover:bg-sky-400/15 transition-colors disabled:opacity-40 flex items-center justify-center min-w-16"
                        onClick={props.onCheckIn}
                        disabled={props.checkingIn}
                    >
                        {props.checkingIn
                            ? <span class="w-3 h-3 border-2 border-sky-300/30 border-t-sky-300 rounded-full animate-spin" />
                            : 'Check In'
                        }
                    </button>
                </Show>
                <button
                    type="button"
                    class="px-2.5 py-1.5 border border-text/25 rounded-sm font-mono text-[10px] tracking-widest uppercase text-text/80 hover:text-text hover:border-accent/60 transition-colors"
                    onClick={() => openQrImageTab(qrPayload(), label())}
                >
                    PNG
                </button>
            </div>
        </div>
    );
};

export const AssetModal: Component<{
    asset: OrganizationAssetData;
    onClose: () => void;
    onSave: (updated: Pick<OrganizationAssetEditForm, 'name' | 'assetCode' | 'totalQuantity' | 'deleteAsset'>) => Promise<void>;
    onCheckInCopy?: (copyId: string) => Promise<void>;
}> = (props) => {
    const [name, setName] = createSignal(props.asset.name);
    const [assetCode, setAssetCode] = createSignal(props.asset.assetCode);
    const [totalQuantity, setTotalQuantity] = createSignal(props.asset.totalQuantity);
    const [deleteAsset, setDeleteAsset] = createSignal(false);
    const [saving, setSaving] = createSignal(false);
    const [saveError, setSaveError] = createSignal('');
    const [saveSuccess, setSaveSuccess] = createSignal(false);
    const [checkingInCopyId, setCheckingInCopyId] = createSignal<string | null>(null);
    const [checkInError, setCheckInError] = createSignal('');

    createEffect((prevId?: string) => {
        const id = props.asset.id;
        if (prevId !== id) {
            setName(props.asset.name);
            setAssetCode(props.asset.assetCode);
            setTotalQuantity(props.asset.totalQuantity);
            setDeleteAsset(false);
            setSaveError('');
            setSaveSuccess(false);
            setCheckingInCopyId(null);
            setCheckInError('');
        }
        return id;
    });

    const copies = () => props.asset.copies ?? [];

    const handleCheckIn = async (copyId: string) => {
        if (!props.onCheckInCopy || checkingInCopyId()) return;
        setCheckingInCopyId(copyId);
        setCheckInError('');
        try {
            await props.onCheckInCopy(copyId);
        } catch (e: any) {
            setCheckInError(e?.message ?? 'Check in failed.');
        } finally {
            setCheckingInCopyId(null);
        }
    };

    const dirty = () =>
        name() !== props.asset.name ||
        assetCode() !== props.asset.assetCode ||
        totalQuantity() !== props.asset.totalQuantity ||
        deleteAsset() !== false;

    const handleSave = async () => {
        if (!name().trim() || !assetCode().trim() || totalQuantity() <= 0) {
            setSaveError('All fields are required.');
            return;
        }
        setSaving(true);
        setSaveError('');
        setSaveSuccess(false);
        try {
            await props.onSave({
                name: name().trim(),
                assetCode: assetCode().trim(),
                totalQuantity: totalQuantity(),
                deleteAsset: deleteAsset(),
            });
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

    const handlePrintAll = () => {
        const count = copies().length;
        openAssetQrSheet(
            copies().map((copy, index) => ({
                name: formatAssetQrLabel(props.asset.assetCode, {
                    copyIndex: index,
                    copyCount: count,
                }),
                endpoint: copy.endpoint || copy.id,
            }))
        );
    };

    return (
        <div
            class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            data-backdrop="true"
            onClick={handleBackdrop}
        >
            <div class="flex flex-col gap-0 bg-surface border border-text/20 rounded-sm shadow-2xl w-full max-w-3xl max-h-[90vh]">

                <div class="flex items-center justify-between px-7 py-5 border-b border-text/15 shrink-0">
                    <div class="flex flex-col gap-0.5 min-w-0">
                        <span class="font-mono font-bold text-sm tracking-widest text-text uppercase truncate">
                            {props.asset.name}
                        </span>
                        <span class="font-mono text-xs text-text/75 tracking-wide">
                            {props.asset.currentQuantity}/{props.asset.totalQuantity} available · {copies().length} copies
                        </span>
                    </div>
                    <button
                        class="font-mono text-xs tracking-widest text-text/75 hover:text-text transition-colors uppercase shrink-0"
                        onClick={props.onClose}
                    >
                        Close
                    </button>
                </div>

                <div class="grid grid-cols-2 gap-0 min-h-0 overflow-hidden flex-1">

                    {/* LEFT — Group edit */}
                    <div class="flex flex-col gap-4 px-7 py-7 border-r border-text/15 overflow-y-auto">
                        <span class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Asset Group</span>

                        <div class="flex flex-col gap-1">
                            <label class="font-mono text-xs font-semibold tracking-widest text-text/80 uppercase">Name</label>
                            <input
                                class={inputBase}
                                value={name()}
                                onInput={e => setName(e.currentTarget.value)}
                                disabled={saving()}
                            />
                        </div>

                        <div class="flex flex-col gap-1">
                            <label class="font-mono text-xs font-semibold tracking-widest text-text/80 uppercase">Asset Code</label>
                            <input
                                class={inputBase}
                                value={assetCode()}
                                onInput={e => setAssetCode(e.currentTarget.value)}
                                disabled={saving()}
                            />
                        </div>

                        <div class="flex flex-col gap-1">
                            <label class="font-mono text-xs font-semibold tracking-widest text-text/80 uppercase">Total Quantity</label>
                            <input
                                class={inputBase}
                                value={totalQuantity()}
                                type="number"
                                min="1"
                                onInput={e => setTotalQuantity(Number(e.currentTarget.value))}
                                disabled={saving()}
                            />
                            <p class="font-mono text-[10px] text-text/70 tracking-wide mt-1">
                                Changing quantity adds or removes available copies.
                            </p>
                        </div>

                        <div class="flex flex-col gap-1">
                            <label class="font-mono text-xs font-semibold tracking-widest text-text/80 uppercase">Current Available</label>
                            <div class="w-full bg-bg/60 border border-text/20 rounded-sm px-6 py-7 font-mono text-text">
                                {props.asset.currentQuantity} / {props.asset.totalQuantity}
                            </div>
                        </div>

                        <div class="flex items-center gap-3">
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={deleteAsset()}
                                class="w-4 h-4 rounded-sm border border-text/35 flex items-center justify-center transition-colors shrink-0"
                                classList={{
                                    'bg-accent border-accent': deleteAsset(),
                                    'bg-transparent': !deleteAsset(),
                                }}
                                onClick={() => setDeleteAsset(v => !v)}
                                disabled={saving()}
                            >
                                {deleteAsset() && (
                                    <svg class="w-3 h-3 text-text" viewBox="0 0 12 12" fill="none">
                                        <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                )}
                            </button>
                            <label
                                class="font-mono text-xs tracking-widest text-red-400 uppercase cursor-pointer select-none"
                                onClick={() => setDeleteAsset(v => !v)}
                            >
                                Delete Asset Group
                            </label>
                        </div>

                        {saveError() && (
                            <p class="font-mono text-xs text-red-400 tracking-wide">{saveError()}</p>
                        )}
                        {saveSuccess() && (
                            <p class="font-mono text-xs text-blue-300 tracking-wide">Saved successfully.</p>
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

                    {/* RIGHT — Individual copies */}
                    <div class="flex flex-col gap-3 px-7 py-7 min-h-0 overflow-hidden">
                        <div class="flex items-center justify-between shrink-0">
                            <span class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Copies</span>
                            <button
                                type="button"
                                class="font-mono text-[10px] font-semibold tracking-widest uppercase text-text/75 hover:text-text transition-colors disabled:opacity-40"
                                onClick={handlePrintAll}
                                disabled={copies().length === 0}
                            >
                                Print All QRs
                            </button>
                        </div>
                        <Show when={checkInError()}>
                            <p class="font-mono text-xs text-red-400 tracking-wide shrink-0">{checkInError()}</p>
                        </Show>
                        <div class="flex-1 overflow-y-auto min-h-0 flex flex-col gap-2">
                            <Show
                                when={copies().length > 0}
                                fallback={
                                    <div class="flex-1 flex items-center justify-center">
                                        <span class="font-mono text-xs text-text/65 tracking-widest uppercase">No copies</span>
                                    </div>
                                }
                            >
                                <For each={copies()}>
                                    {(copy, index) => (
                                        <CopyRow
                                            copy={copy}
                                            index={index()}
                                            assetCode={props.asset.assetCode}
                                            copyCount={copies().length}
                                            checkingIn={checkingInCopyId() === copy.id}
                                            onCheckIn={
                                                props.onCheckInCopy && copy.checkedOut
                                                    ? () => void handleCheckIn(copy.id)
                                                    : undefined
                                            }
                                        />
                                    )}
                                </For>
                            </Show>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const AssetCard: Component<{ asset: OrganizationAssetData; onClick: () => void }> = (props) => {
    const latestActivity = (): { date: Date; label: 'In' | 'Out' } | null => {
        const { checkInTime, checkOutTime } = props.asset;
        if (!checkInTime && !checkOutTime) return null;
        if (checkInTime && !checkOutTime) return { date: new Date(checkInTime), label: 'In' };
        if (!checkInTime && checkOutTime) return { date: new Date(checkOutTime), label: 'Out' };
        const i = new Date(checkInTime!);
        const o = new Date(checkOutTime!);
        return i >= o ? { date: i, label: 'In' } : { date: o, label: 'Out' };
    };

    return (
        <div
            class="flex items-center justify-between px-4 py-3 mx-1 bg-surface border border-text/20 rounded-sm hover:border-accent/60 hover:bg-accent/10 transition-all duration-150 group cursor-pointer"
            onClick={props.onClick}
        >
            <div class="flex flex-col gap-0.5 min-w-0">
                <span class="font-mono text-sm tracking-wide text-text group-hover:text-text transition-colors truncate">
                    {props.asset.name}
                </span>
                <span class="font-mono text-xs text-text/75 tracking-wide truncate">
                    {props.asset.assetCode}
                </span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="font-mono text-xs font-semibold text-text/80 tracking-wide">
                    {props.asset.currentQuantity}/{props.asset.totalQuantity}
                </span>
                {latestActivity()
                    ? (
                        <>
                            <span class="font-mono text-xs font-semibold text-text/70 tracking-widest uppercase">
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
                        'bg-accent': props.asset.currentQuantity < props.asset.totalQuantity,
                        'bg-text/35': props.asset.currentQuantity >= props.asset.totalQuantity,
                    }}
                    title={props.asset.currentQuantity < props.asset.totalQuantity ? 'Checked out' : 'All in'}
                />
            </div>
        </div>
    );
};

export const AddAssetForm: Component<{ orgId: string; onAdd: (data: AddAssetFormData) => Promise<void> }> = (props) => {
    const [name, setName] = createSignal('');
    const [assetCode, setAssetCode] = createSignal('');
    const [totalQuantity, setTotalQuantity] = createSignal(1);
    const [loading, setLoading] = createSignal(false);
    const [error, setError] = createSignal('');
    const [success, setSuccess] = createSignal(false);

    const handleSubmit = async () => {
        if (!name().trim() || !assetCode().trim() || !totalQuantity()) {
            setError('All fields are required.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess(false);
        try {
            await props.onAdd({
                name: name().trim(),
                orgId: props.orgId,
                assetCode: assetCode().trim(),
                totalQuantity: totalQuantity(),
            });
            setName('');
            setAssetCode('');
            setTotalQuantity(1);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 2500);
        } catch (e: any) {
            setError(e?.message ?? 'Failed to add asset.');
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
                    placeholder="Book"
                    value={name()}
                    onInput={e => setName(e.currentTarget.value)}
                    disabled={loading()}
                />
            </div>
            <div class="flex flex-col gap-1">
                <label class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Asset Code</label>
                <input
                    class={inputBase}
                    placeholder="BK-001"
                    value={assetCode()}
                    onInput={e => setAssetCode(e.currentTarget.value)}
                    disabled={loading()}
                />
            </div>
            <div class="flex flex-col gap-1">
                <label class="font-mono text-xs font-semibold tracking-widest text-text/85 uppercase">Total Quantity</label>
                <input
                    class={inputBase}
                    type="number"
                    placeholder="1"
                    value={totalQuantity()}
                    onInput={e => setTotalQuantity(parseInt(e.currentTarget.value) || 1)}
                    disabled={loading()}
                />
                <p class="font-mono text-[10px] text-text/75 tracking-wide mt-1">
                    Creates one QR code per copy.
                </p>
            </div>

            {error() && (
                <p class="font-mono text-xs text-red-400/80 tracking-wide">{error()}</p>
            )}
            {success() && (
                <p class="font-mono text-xs text-accent/80 tracking-wide">Asset added successfully.</p>
            )}

            <button
                class="mt-1 w-full py-3 bg-accent text-text font-mono text-sm tracking-widest uppercase rounded-sm hover:bg-accent/85 active:scale-[0.98] transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                onClick={handleSubmit}
                disabled={loading()}
            >
                {loading()
                    ? <span class="w-4 h-4 border-2 border-text/20 border-t-text rounded-full animate-spin" />
                    : 'Add Asset'
                }
            </button>
        </div>
    );
};

export const AddAssetsCsvForm: Component<{
    orgId: string;
    onAddCsv: (file: File) => Promise<number>;
}> = (props) => {
    const [csvFile, setCsvFile] = createSignal<File | null>(null);
    const [loading, setLoading] = createSignal(false);
    const [error, setError] = createSignal('');
    const [success, setSuccess] = createSignal('');
    let fileInputRef: HTMLInputElement | undefined;

    const onFileChange = (e: Event) => {
        const file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
        const lower = file?.name.toLowerCase() ?? '';
        if (file && !(lower.endsWith('.csv') || lower.endsWith('.tsv'))) {
            setError('File must be a .csv or .tsv');
            setCsvFile(null);
            return;
        }
        setError('');
        setSuccess('');
        setCsvFile(file);
    };

    const clearFile = () => {
        setCsvFile(null);
        setError('');
        setSuccess('');
        if (fileInputRef) fileInputRef.value = '';
    };

    const handleSubmit = async () => {
        const file = csvFile();
        if (!file) {
            setError('Assets CSV is required.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess('');
        try {
            const count = await props.onAddCsv(file);
            clearFile();
            setSuccess(`${count} asset${count === 1 ? '' : 's'} added successfully.`);
            setTimeout(() => setSuccess(''), 2500);
        } catch (e: any) {
            setError(e?.message ?? 'Failed to upload assets CSV.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div class="flex flex-col gap-3 mx-3 py-2">
            <p class="font-mono text-xs text-text/80 tracking-wide leading-relaxed">
                Required columns: asset_code, asset_name, total_quantity. Extra columns (e.g. borrowed notes) are ignored. Each row creates a group with one QR per copy.
            </p>

            <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,text/csv,text/tab-separated-values"
                class="hidden"
                onChange={onFileChange}
                disabled={loading()}
            />

            {csvFile()
                ? (
                    <div class="flex items-center justify-between gap-3 w-full px-3 py-2.5 border border-text/25 rounded-sm bg-bg/60">
                        <span class="font-mono text-sm text-text truncate">{csvFile()!.name}</span>
                        <button
                            type="button"
                            onClick={clearFile}
                            disabled={loading()}
                            class="font-mono text-xs tracking-widest text-text/75 hover:text-text uppercase disabled:opacity-50"
                        >
                            Clear
                        </button>
                    </div>
                )
                : (
                    <button
                        type="button"
                        onClick={() => fileInputRef?.click()}
                        disabled={loading()}
                        class="flex items-center gap-3 w-full px-3 py-2.5 border border-dashed border-text/30 rounded-sm font-mono text-sm text-text/80 hover:border-accent hover:text-accent transition-colors disabled:opacity-50"
                    >
                        Upload assets CSV
                    </button>
                )
            }

            {error() && (
                <p class="font-mono text-xs text-red-400/80 tracking-wide">{error()}</p>
            )}
            {success() && (
                <p class="font-mono text-xs text-accent/80 tracking-wide">{success()}</p>
            )}

            <button
                class="mt-1 w-full py-3 bg-accent text-text font-mono text-sm tracking-widest uppercase rounded-sm hover:bg-accent/85 active:scale-[0.98] transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                onClick={handleSubmit}
                disabled={loading() || !csvFile()}
            >
                {loading()
                    ? <span class="w-4 h-4 border-2 border-text/20 border-t-text rounded-full animate-spin" />
                    : 'Import Assets CSV'
                }
            </button>
        </div>
    );
};
