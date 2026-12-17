"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PixelPanel } from "@/components/pixel-ui/pixel-panel";
import { PixelButton } from "@/components/pixel-ui/pixel-button";
import { PixelBadge } from "@/components/pixel-ui/pixel-badge";
import { PixelIcon } from "@/components/pixel-ui/pixel-icons";
import type { ServerMod, Workspace } from "@/core/types";

export function ModsClient({
  initialMods,
  workspace,
  sftpConfigured = false,
}: {
  initialMods: ServerMod[];
  workspace: Workspace;
  sftpConfigured?: boolean;
}) {
  const [mods, setMods] = useState<ServerMod[]>(initialMods);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "minecolonies" | "notes">("all");
  const [panelMode, setPanelMode] = useState<"none" | "add" | "import">("none");
  const [editingMod, setEditingMod] = useState<ServerMod | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Single Add state
  const [modName, setModName] = useState("");
  const [modVersion, setModVersion] = useState("");
  const [autoEnrich, setAutoEnrich] = useState(true);
  const [busy, setBusy] = useState(false);

  // Bulk import state
  const [bulkText, setBulkText] = useState("");
  const [bulkEnrich, setBulkEnrich] = useState(true);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Edit drawer state
  const [editIntegrates, setEditIntegrates] = useState(false);
  const [editIntegrationSummary, setEditIntegrationSummary] = useState("");
  const [editWikiUrl, setEditWikiUrl] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editNotes, setEditNotes] = useState("");

  async function refreshMods() {
    const res = await fetch("/api/mods");
    if (res.ok) {
      const data = await res.json();
      setMods(data.mods as ServerMod[]);
    }
  }

  function openEditor(m: ServerMod) {
    setEditingMod(m);
    setEditIntegrates(m.integratesMinecolonies);
    setEditIntegrationSummary(m.integrationSummary);
    setEditWikiUrl(m.wikiUrl);
    setEditDescription(m.description);
    setEditNotes(m.customMarkdownNotes);
  }

  async function handleAddMod(e: React.FormEvent) {
    e.preventDefault();
    if (!modName.trim()) return;
    setBusy(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/mods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: modName.trim(),
          version: modVersion.trim(),
          autoEnrich,
        }),
      });
      if (res.ok) {
        setModName("");
        setModVersion("");
        await refreshMods();
        setImportStatus("Mod added and indexed for MARMOT AI.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkTextImport(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkText.trim()) return;
    setBusy(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/mods/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: bulkText, enrich: bulkEnrich }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportStatus(`Error: ${data.error}`);
      } else {
        setBulkText("");
        await refreshMods();
        setImportStatus(
          `Imported ${data.importedCount} mods (${data.integrationCount} detected MineColonies integrations).`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSftpModsSync() {
    setBusy(true);
    setImportStatus("Listing mods/*.jar from Campfire SFTP (Read-Only)...");
    try {
      const res = await fetch("/api/mods/sftp-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrich: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportStatus(`Error: ${data.error}`);
      } else {
        await refreshMods();
        setImportStatus(
          `Synced ${data.importedCount} mods from ${data.jarCount} remote .jar files via Read-Only SFTP (${data.integrationCount} MineColonies integrations detected).`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleFileImport(file: File) {
    setBusy(true);
    setImportStatus(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("enrich", String(bulkEnrich));
      const res = await fetch("/api/mods/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setImportStatus(`Error: ${data.error}`);
      } else {
        await refreshMods();
        setImportStatus(
          `Imported ${data.importedCount} mods from ${file.name} (${data.integrationCount} MineColonies integrations detected).`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMod) return;
    setBusy(true);
    try {
      const res = await fetch("/api/mods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modId: editingMod.id,
          integratesMinecolonies: editIntegrates,
          integrationSummary: editIntegrationSummary,
          wikiUrl: editWikiUrl,
          description: editDescription,
          customMarkdownNotes: editNotes,
        }),
      });
      if (res.ok) {
        setEditingMod(null);
        await refreshMods();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMod(modId: string) {
    const res = await fetch(`/api/mods?modId=${modId}`, { method: "DELETE" });
    if (res.ok) {
      if (editingMod?.id === modId) setEditingMod(null);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(modId);
        return next;
      });
      await refreshMods();
    }
  }

  function toggleSelectMod(modId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(modId)) next.delete(modId);
      else next.add(modId);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedIds(new Set(filteredMods.map((m) => m.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  async function handleBulkDelete(mode: "selected" | "all") {
    const count = mode === "all" ? mods.length : selectedIds.size;
    if (count === 0) return;
    const msg =
      mode === "all"
        ? `Delete ALL ${mods.length} mods from the server modlist? This cannot be undone.`
        : `Delete ${count} selected mod${count > 1 ? "s" : ""} from the server modlist?`;
    if (!confirm(msg)) return;

    setBusy(true);
    setImportStatus(null);
    try {
      const res = await fetch("/api/mods", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "all"
            ? { all: true }
            : { modIds: Array.from(selectedIds) }
        ),
      });
      const data = await res.json();
      if (res.ok) {
        if (
          editingMod &&
          (mode === "all" || selectedIds.has(editingMod.id))
        ) {
          setEditingMod(null);
        }
        setSelectedIds(new Set());
        await refreshMods();
        setImportStatus(`Deleted ${data.deletedCount} mod(s) from the server modlist.`);
      } else {
        setImportStatus(`Error: ${data.error || "Bulk delete failed"}`);
      }
    } finally {
      setBusy(false);
    }
  }

  const filteredMods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mods.filter((m) => {
      if (filter === "minecolonies" && !m.integratesMinecolonies) return false;
      if (filter === "notes" && !m.customMarkdownNotes.trim()) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.integrationSummary.toLowerCase().includes(q) ||
        m.categories.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [mods, query, filter]);

  const integratingCount = mods.filter((m) => m.integratesMinecolonies).length;
  const notesCount = mods.filter((m) => m.customMarkdownNotes.trim()).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <PixelIcon name="package" size={26} />
            <h1 className="font-pixel text-2xl text-[#f7d665]">
              Server Modlist
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#98a3bc]">
            Global mod catalog for <strong>{workspace.name}</strong> (MC{" "}
            {workspace.mcVersion} · {workspace.modloader}), with MineColonies
            integration awareness and AI knowledge notes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {sftpConfigured && (
            <PixelButton
              size="sm"
              variant="emerald"
              disabled={busy}
              onClick={() => void handleSftpModsSync()}
            >
              {busy ? "Syncing SFTP..." : "Sync mods/ via SFTP"}
            </PixelButton>
          )}
          <PixelButton
            size="sm"
            variant={panelMode === "add" ? "emerald" : "stone"}
            onClick={() => setPanelMode((m) => (m === "add" ? "none" : "add"))}
          >
            + Add Mod
          </PixelButton>
          <PixelButton
            size="sm"
            variant={panelMode === "import" ? "copper" : "stone"}
            onClick={() =>
              setPanelMode((m) => (m === "import" ? "none" : "import"))
            }
          >
            Bulk Import (.mrpack / .jar / manifest)
          </PixelButton>
        </div>
      </div>

      {importStatus && (
        <div className="border-2 border-[#33a396] bg-[#143834] px-4 py-2.5 text-xs text-[#98f2e8]">
          {importStatus}
        </div>
      )}

      {/* Quick Add Panel */}
      {panelMode === "add" && (
        <PixelPanel
          variant="stone"
          title="Add Single Mod"
          subtitle="Optionally queries Modrinth API for description, categories, and wiki link."
        >
          <form
            onSubmit={handleAddMod}
            className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="lg:col-span-2">
              <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                Mod Name or Slug *
              </label>
              <input
                type="text"
                required
                value={modName}
                onChange={(e) => setModName(e.target.value)}
                placeholder="e.g. Create, Farmer's Delight, Structurize, Waystones..."
                className="pixel-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-pixel text-[10px] text-[#98a3bc]">
                Version (optional)
              </label>
              <input
                type="text"
                value={modVersion}
                onChange={(e) => setModVersion(e.target.value)}
                placeholder="e.g. 1.21.1-1.2.6"
                className="pixel-input w-full px-3 py-2 text-sm font-mono-code"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-xs text-[#c3cde0]">
                <input
                  type="checkbox"
                  checked={autoEnrich}
                  onChange={(e) => setAutoEnrich(e.target.checked)}
                  className="accent-[#2ec26b]"
                />
                Auto-enrich via Modrinth
              </label>
              <PixelButton type="submit" variant="emerald" size="sm" disabled={busy}>
                {busy ? "Adding..." : "Add Mod"}
              </PixelButton>
            </div>
          </form>
        </PixelPanel>
      )}

      {/* Bulk Import Panel */}
      {panelMode === "import" && (
        <PixelPanel
          variant="stone"
          title="Bulk Import Mods"
          subtitle="Upload a Modrinth .mrpack, modrinth.index.json, CurseForge manifest.json, or paste your mods/ folder .jar filenames."
        >
          <div className="grid gap-5 p-4 lg:grid-cols-2">
            <div className="pixel-slot flex flex-col justify-between p-4">
              <div>
                <h3 className="font-pixel text-xs text-[#70e6d8]">
                  Option A — Upload Pack Manifest
                </h3>
                <p className="mt-1 text-xs text-[#98a3bc]">
                  Supports <code className="font-mono-code">.mrpack</code>,{" "}
                  <code className="font-mono-code">modrinth.index.json</code>,{" "}
                  <code className="font-mono-code">manifest.json</code> (CurseForge),
                  or a <code className="font-mono-code">.txt</code> list.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[#c3cde0]">
                  <input
                    type="checkbox"
                    checked={bulkEnrich}
                    onChange={(e) => setBulkEnrich(e.target.checked)}
                    className="accent-[#33a396]"
                  />
                  Enrich via Modrinth API
                </label>
                <label className="pixel-btn bg-[#33a396] px-4 py-2 text-xs text-[#071c1a]">
                  <span>{busy ? "Importing..." : "Upload File"}</span>
                  <input
                    type="file"
                    accept=".mrpack,.json,.txt,.zip"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileImport(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <form
              onSubmit={handleBulkTextImport}
              className="pixel-slot flex flex-col gap-2.5 p-4"
            >
              <h3 className="font-pixel text-xs text-[#6bf0a0]">
                Option B — Paste .jar Filenames or Mod Names
              </h3>
              <textarea
                rows={4}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={`minecolonies-1.21.1-1.1.825.jar\ndomum_ornamentum-1.21.1-1.0.200.jar\nFarmersDelight-1.21.1-1.2.6.jar\nCreate`}
                className="pixel-input w-full p-2.5 font-mono-code text-xs"
              />
              <div className="flex justify-end">
                <PixelButton
                  type="submit"
                  variant="emerald"
                  size="sm"
                  disabled={busy}
                >
                  {busy ? "Importing..." : "Parse & Import List"}
                </PixelButton>
              </div>
            </form>
          </div>
        </PixelPanel>
      )}

      {/* Search & Filter Strip */}
      <PixelPanel className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search installed mods, categories, or MineColonies integrations..."
            className="pixel-input w-full px-3.5 py-2 text-sm md:max-w-md"
          />
          <div className="flex flex-wrap gap-1.5">
            <PixelButton
              size="sm"
              variant={filter === "all" ? "emerald" : "stone"}
              onClick={() => setFilter("all")}
            >
              All ({mods.length})
            </PixelButton>
            <PixelButton
              size="sm"
              variant={filter === "minecolonies" ? "copper" : "stone"}
              onClick={() => setFilter("minecolonies")}
            >
              MineColonies Integrations ({integratingCount})
            </PixelButton>
            <PixelButton
              size="sm"
              variant={filter === "notes" ? "gold" : "stone"}
              onClick={() => setFilter("notes")}
            >
              With AI Notes ({notesCount})
            </PixelButton>
          </div>
        </div>

        {/* Bulk Selection & Deletion Bar */}
        {mods.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#262d40] pt-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllVisible}
                className="font-pixel text-[10px] text-[#70e6d8] hover:underline"
              >
                Select Visible ({filteredMods.length})
              </button>
              {selectedIds.size > 0 && (
                <>
                  <span className="text-[#495473]">·</span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="font-pixel text-[10px] text-[#98a3bc] hover:text-white"
                  >
                    Clear Selection ({selectedIds.size})
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.size > 0 && (
                <PixelButton
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => void handleBulkDelete("selected")}
                >
                  Delete Selected ({selectedIds.size})
                </PixelButton>
              )}
              <PixelButton
                size="sm"
                variant="stone"
                disabled={busy}
                onClick={() => void handleBulkDelete("all")}
              >
                Clear All Mods
              </PixelButton>
            </div>
          </div>
        )}
      </PixelPanel>

      {/* Mod Editor Drawer / Inline Panel */}
      {editingMod && (
        <PixelPanel
          variant="oak"
          title={`Edit Mod & AI Knowledge — ${editingMod.name}`}
          subtitle="Notes added here are automatically indexed into MARMOT's AI Context and readable via read_mod_notes."
          headerRight={
            <PixelButton
              size="sm"
              variant="stone"
              onClick={() => setEditingMod(null)}
            >
              Close
            </PixelButton>
          }
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-pixel text-[10px] text-[#f0e0cc]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="pixel-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-pixel text-[10px] text-[#f0e0cc]">
                  Wiki / Docs URL
                </label>
                <input
                  type="url"
                  value={editWikiUrl}
                  onChange={(e) => setEditWikiUrl(e.target.value)}
                  placeholder="https://..."
                  className="pixel-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="pixel-slot space-y-2.5 p-3.5">
              <label className="flex items-center gap-2 font-pixel text-xs text-[#6bf0a0]">
                <input
                  type="checkbox"
                  checked={editIntegrates}
                  onChange={(e) => setEditIntegrates(e.target.checked)}
                  className="h-4 w-4 accent-[#2ec26b]"
                />
                Integrates with / Synergizes with MineColonies
              </label>
              <input
                type="text"
                value={editIntegrationSummary}
                onChange={(e) => setEditIntegrationSummary(e.target.value)}
                placeholder="Explain how this mod connects to MineColonies (e.g. recipes, crops, chunk loading, warehouse automation)..."
                className="pixel-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block font-pixel text-[10px] text-[#f0e0cc]">
                Custom Markdown Guide / Notes for MARMOT AI
              </label>
              <textarea
                rows={5}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Paste server config rules, custom recipes, or how-to notes for this mod so you can ask MARMOT about it later..."
                className="pixel-input w-full p-3 font-mono-code text-xs"
              />
            </div>

            <div className="flex justify-between">
              <PixelButton
                type="button"
                variant="danger"
                size="sm"
                onClick={() => handleDeleteMod(editingMod.id)}
              >
                Delete Mod
              </PixelButton>
              <PixelButton type="submit" variant="emerald" disabled={busy}>
                {busy ? "Saving..." : "Save Mod Details"}
              </PixelButton>
            </div>
          </form>
        </PixelPanel>
      )}

      {/* Mods Grid */}
      {filteredMods.length === 0 ? (
        <PixelPanel className="p-8 text-center">
          <p className="font-pixel text-sm text-[#f7d665]">
            {mods.length === 0
              ? "No Mods Registered Yet"
              : "No mods match your current filter"}
          </p>
          <p className="mt-1.5 text-xs text-[#98a3bc]">
            Use <strong>Bulk Import</strong> to paste your Campfire Hosting{" "}
            <code className="font-mono-code">mods/</code> folder filenames or upload
            your modpack manifest. MARMOT will automatically detect MineColonies
            integrations!
          </p>
        </PixelPanel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredMods.map((m) => {
            const askQuery = encodeURIComponent(
              `How does the installed mod "${m.name}" work, and how can I use it alongside my MineColonies colony?`
            );
            const isSelected = selectedIds.has(m.id);
            return (
              <PixelPanel
                key={m.id}
                className={`flex flex-col justify-between p-4 ${
                  isSelected
                    ? "border-[#d94c4c] bg-[#24161a]"
                    : m.integratesMinecolonies
                      ? "border-[#2ec26b]/80"
                      : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectMod(m.id)}
                        aria-label={`Select ${m.name}`}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#d94c4c]"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate font-pixel text-sm text-[#f4f7ff]">
                          {m.name}
                        </h3>
                        {m.version && (
                          <p className="font-mono-code text-[10px] text-[#7f8ba6]">
                            v{m.version} · {m.sourcePlatform}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      {m.integratesMinecolonies && (
                        <PixelBadge tone="emerald">MC Integration</PixelBadge>
                      )}
                      {m.customMarkdownNotes.trim() && (
                        <PixelBadge tone="gold">AI Notes</PixelBadge>
                      )}
                    </div>
                  </div>

                  {m.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-[#b7c2d9]">
                      {m.description}
                    </p>
                  )}

                  {m.integratesMinecolonies && m.integrationSummary && (
                    <div className="mt-2.5 border-l-4 border-[#2ec26b] bg-[#13291d] px-2.5 py-1.5 text-xs text-[#a9f5c8]">
                      {m.integrationSummary}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#262d40] pt-2.5 text-xs">
                  <div className="flex flex-wrap gap-2.5">
                    {m.externalUrl && (
                      <a
                        href={m.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-pixel text-[10px] text-[#70e6d8] hover:underline"
                      >
                        Mod Page ↗
                      </a>
                    )}
                    {m.wikiUrl && (
                      <a
                        href={m.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-pixel text-[10px] text-[#f7d665] hover:underline"
                      >
                        Wiki ↗
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(m)}
                      className="font-pixel text-[10px] text-[#dce3f2] hover:text-[#6bf0a0]"
                    >
                      Edit / AI Notes
                    </button>
                    <Link
                      href={`/assistant?q=${askQuery}`}
                      className="font-pixel text-[10px] text-[#6bf0a0] hover:underline"
                    >
                      Ask AI →
                    </Link>
                  </div>
                </div>
              </PixelPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
