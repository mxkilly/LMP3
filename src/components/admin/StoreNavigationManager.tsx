"use client";

import { memo, useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  MAX_STOREFRONT_NAVIGATION_ITEMS,
  storefrontNavigationIssues,
  type StorefrontNavigationConfig,
  type StorefrontNavigationConfigItem,
  type StorefrontNavigationIssue,
} from "@/lib/storefrontNavigation";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";

export interface NavigationCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface StoreNavigationBootstrap {
  configured: boolean;
  configurationError?: string | null;
  config: StorefrontNavigationConfig;
  categories: NavigationCategory[];
  issues?: StorefrontNavigationIssue[];
}

const EMPTY_NAVIGATION_ISSUES: StorefrontNavigationIssue[] = [];

function newItemId() {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ? `navigation-${uuid}` : `navigation-${Date.now()}`;
}

export function moveNavigationEntry<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

const ToggleField = memo(function ToggleField({
  checked,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={`flex min-h-11 items-center gap-2 text-sm ${disabled ? "text-gray-400" : "cursor-pointer text-gray-700"}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 flex-shrink-0 accent-brand-pink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-pink"
      />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  );
});

interface NavigationItemCardProps {
  item: StorefrontNavigationConfigItem;
  index: number;
  totalItems: number;
  expanded: boolean;
  categories: NavigationCategory[];
  categoryById: Map<string, NavigationCategory>;
  childrenByParent: Map<string, NavigationCategory[]>;
  issues: StorefrontNavigationIssue[];
  onToggleExpanded: (itemId: string) => void;
  onUpdate: (
    itemId: string,
    update: (item: StorefrontNavigationConfigItem) => StorefrontNavigationConfigItem,
  ) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (itemId: string) => void;
}

const NavigationItemCard = memo(function NavigationItemCard({
  item,
  index,
  totalItems,
  expanded,
  categories,
  categoryById,
  childrenByParent,
  issues,
  onToggleExpanded,
  onUpdate,
  onMove,
  onRemove,
}: NavigationItemCardProps) {
  const [childrenOpen, setChildrenOpen] = useState(false);
  const selectedCategoryId = item.destination.type === "category" ? item.destination.categoryId : null;
  const directChildren = selectedCategoryId ? (childrenByParent.get(selectedCategoryId) ?? []) : [];
  const selectedChildren = useMemo(() => item.childCategoryIds.map((id) => {
    const category = categoryById.get(id);
    return {
      id,
      name: category?.name ?? "Missing category",
      unavailable: !category || category.parentId !== selectedCategoryId || !category.isActive,
    };
  }), [categoryById, item.childCategoryIds, selectedCategoryId]);
  const destinationValue = item.destination.type === "category"
    ? `category:${item.destination.categoryId}`
    : `internal:${item.destination.key}`;

  const setDestination = (value: string) => {
    if (value.startsWith("internal:")) {
      onUpdate(item.id, (current) => ({
        ...current,
        destination: { type: "internal", key: value.slice(9) as "shop" | "new-in" | "sale" },
        dropdownEnabled: false,
        childCategoryIds: [],
      }));
      return;
    }
    const categoryId = value.startsWith("category:") ? value.slice(9) : "";
    onUpdate(item.id, (current) => ({
      ...current,
      destination: { type: "category", categoryId },
      childCategoryIds: current.childCategoryIds.filter((id) => categoryById.get(id)?.parentId === categoryId),
    }));
  };

  const toggleChild = (categoryId: string, checked: boolean) => {
    onUpdate(item.id, (current) => ({
      ...current,
      childCategoryIds: checked
        ? [...new Set([...current.childCategoryIds, categoryId])]
        : current.childCategoryIds.filter((id) => id !== categoryId),
    }));
  };

  return (
    <article className="admin-long-item min-w-0 border border-gray-200 bg-white shadow-[0_1px_0_rgba(0,0,0,0.02)]">
      <div className="flex min-w-0 flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
        <button
          type="button"
          onClick={() => onToggleExpanded(item.id)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
          aria-expanded={expanded}
          aria-controls={`navigation-editor-${item.id}`}
        >
          <span className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center bg-gray-100 text-gray-600" aria-hidden="true">
            {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">Menu item {index + 1}</span>
            <span className="block truncate text-sm font-bold text-gray-950">{item.label || "Untitled menu item"}</span>
            <span className="mt-0.5 block text-xs text-gray-500">
              {expanded ? "Close editor" : "Edit label, destination and dropdown"}
            </span>
          </span>
        </button>

        <div className="grid w-full grid-cols-3 gap-2 sm:w-auto" aria-label={`${item.label || "Menu item"} order controls`}>
          <button type="button" onClick={() => onMove(index, index - 1)} disabled={index === 0} className="inline-flex min-h-11 items-center justify-center gap-1 border border-gray-200 px-2 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30" aria-label={`Move ${item.label} up`}>
            <ArrowUp size={15} aria-hidden="true" /><span className="hidden md:inline">Up</span>
          </button>
          <button type="button" onClick={() => onMove(index, index + 1)} disabled={index === totalItems - 1} className="inline-flex min-h-11 items-center justify-center gap-1 border border-gray-200 px-2 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-30" aria-label={`Move ${item.label} down`}>
            <ArrowDown size={15} aria-hidden="true" /><span className="hidden md:inline">Down</span>
          </button>
          <button type="button" onClick={() => onRemove(item.id)} className="inline-flex min-h-11 items-center justify-center gap-1 border border-red-200 px-2 text-xs font-bold text-red-700 hover:bg-red-50" aria-label={`Remove ${item.label} from navigation`}>
            <Trash2 size={15} aria-hidden="true" /><span className="hidden md:inline">Remove</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-gray-100 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-gray-500 sm:px-4">
        <span>{item.visible ? "Visible" : "Hidden"}</span>
        <span aria-hidden="true">·</span>
        <span>{item.highlighted ? "Highlighted" : "Standard"}</span>
        <span aria-hidden="true">·</span>
        <span>{item.dropdownEnabled ? `${item.childCategoryIds.length} dropdown items` : "No dropdown"}</span>
      </div>

      {expanded && (
        <div id={`navigation-editor-${item.id}`} className="min-w-0 border-t border-gray-200 p-3 sm:p-5">
          {issues.length > 0 && (
            <div className="mb-4 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                <ul className="min-w-0 space-y-1">
                  {issues.map((issue, issueIndex) => <li className="break-words" key={`${issue.code}-${issue.categoryId ?? issueIndex}`}>{issue.message}</li>)}
                </ul>
              </div>
            </div>
          )}

          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor={`nav-label-${item.id}`} className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">Customer Label</label>
              <input
                id={`nav-label-${item.id}`}
                type="text"
                maxLength={40}
                value={item.label}
                onChange={(event) => onUpdate(item.id, (current) => ({ ...current, label: event.target.value }))}
                className="mt-1 min-h-11 w-full min-w-0 border border-gray-300 px-3 text-sm focus-visible:border-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink/30"
              />
              <p className="mt-1 text-xs text-gray-500">Display only; the category name stays unchanged.</p>
            </div>
            <div className="min-w-0">
              <label htmlFor={`nav-destination-${item.id}`} className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">Destination</label>
              <select
                id={`nav-destination-${item.id}`}
                value={destinationValue}
                onChange={(event) => setDestination(event.target.value)}
                className="mt-1 min-h-11 w-full min-w-0 border border-gray-300 bg-white px-3 text-sm focus-visible:border-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink/30"
              >
                {item.destination.type === "category" && !categoryById.has(item.destination.categoryId) && (
                  <option value={destinationValue}>Missing category — choose a replacement</option>
                )}
                <optgroup label="Categories">
                  {categories.map((category) => (
                    <option key={category.id} value={`category:${category.id}`} disabled={!category.isActive}>
                      {category.parentId ? "— " : ""}{category.name}{category.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Built-in Store Routes">
                  <option value="internal:shop">All Products</option>
                  <option value="internal:new-in">New In</option>
                  <option value="internal:sale">Sale</option>
                </optgroup>
              </select>
            </div>
          </div>

          <div className="mt-4 grid min-w-0 gap-x-8 border-y border-gray-100 py-2 sm:grid-cols-3">
            <ToggleField checked={item.visible} label="Visible in menu" onChange={(checked) => onUpdate(item.id, (current) => ({ ...current, visible: checked }))} />
            <ToggleField checked={item.highlighted} label="Use LAMPSI accent" onChange={(checked) => onUpdate(item.id, (current) => ({ ...current, highlighted: checked }))} />
            <ToggleField
              checked={item.dropdownEnabled}
              disabled={item.destination.type !== "category" || directChildren.length === 0}
              label="Enable dropdown"
              onChange={(checked) => onUpdate(item.id, (current) => ({ ...current, dropdownEnabled: checked }))}
            />
          </div>

          {item.destination.type === "category" && directChildren.length > 0 && (
            <div className="mt-4 min-w-0">
              <button
                type="button"
                onClick={() => setChildrenOpen((current) => !current)}
                className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 border border-gray-200 px-3 text-left"
                aria-expanded={childrenOpen}
              >
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">Dropdown Categories</span>
                  <span className="mt-0.5 block break-words text-xs text-gray-500">{item.childCategoryIds.length} selected from {directChildren.length} direct children</span>
                </span>
                {childrenOpen ? <ChevronUp size={17} className="flex-shrink-0" aria-hidden="true" /> : <ChevronDown size={17} className="flex-shrink-0" aria-hidden="true" />}
              </button>

              {childrenOpen && (
                <div className="border-x border-b border-gray-200 p-3 sm:p-4">
                  <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {directChildren.map((child) => (
                      <label key={child.id} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 border border-gray-200 px-3 text-sm text-gray-700 hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={item.childCategoryIds.includes(child.id)}
                          onChange={(event) => toggleChild(child.id, event.target.checked)}
                          className="h-5 w-5 flex-shrink-0 accent-brand-pink"
                        />
                        <span className="min-w-0 break-words">{child.name}</span>
                      </label>
                    ))}
                  </div>

                  {selectedChildren.length > 0 && (
                    <ol className="mt-3 space-y-2" aria-label={`${item.label} dropdown order`}>
                      {selectedChildren.map((child, childIndex) => (
                        <li key={child.id} className="flex min-h-11 min-w-0 items-center gap-1 border border-gray-200 bg-gray-50 px-2 sm:gap-2 sm:px-3">
                          <span className="w-5 flex-shrink-0 text-xs font-bold text-gray-400">{childIndex + 1}</span>
                          <span className={`min-w-0 flex-1 break-words text-sm font-semibold ${child.unavailable ? "text-amber-800" : "text-gray-800"}`}>{child.name}</span>
                          <button type="button" onClick={() => onUpdate(item.id, (current) => ({ ...current, childCategoryIds: moveNavigationEntry(current.childCategoryIds, childIndex, childIndex - 1) }))} disabled={childIndex === 0} className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center text-gray-600 hover:bg-white disabled:opacity-30" aria-label={`Move ${child.name} up`}><ArrowUp size={14} aria-hidden="true" /></button>
                          <button type="button" onClick={() => onUpdate(item.id, (current) => ({ ...current, childCategoryIds: moveNavigationEntry(current.childCategoryIds, childIndex, childIndex + 1) }))} disabled={childIndex === selectedChildren.length - 1} className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center text-gray-600 hover:bg-white disabled:opacity-30" aria-label={`Move ${child.name} down`}><ArrowDown size={14} aria-hidden="true" /></button>
                          <button type="button" onClick={() => toggleChild(child.id, false)} className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center text-red-600 hover:bg-white" aria-label={`Remove ${child.name} from dropdown`}><Trash2 size={14} aria-hidden="true" /></button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>
          )}

          {!item.visible && (
            <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-gray-500"><EyeOff size={14} aria-hidden="true" /> Hidden from desktop, tablet and mobile navigation.</p>
          )}
        </div>
      )}
    </article>
  );
});

export default function StoreNavigationManager({ initialData }: { initialData: StoreNavigationBootstrap }) {
  const notifications = useAdminNotifications();
  const [config, setConfig] = useState(() => initialData.config);
  const [configured, setConfigured] = useState(initialData.configured);
  const [configurationError, setConfigurationError] = useState(initialData.configurationError ?? "");
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categories = initialData.categories;

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const childrenByParent = useMemo(() => {
    const result = new Map<string, NavigationCategory[]>();
    for (const category of categories) {
      if (!category.parentId || !category.isActive) continue;
      const children = result.get(category.parentId) ?? [];
      children.push(category);
      result.set(category.parentId, children);
    }
    return result;
  }, [categories]);
  const localIssues = useMemo(
    () => storefrontNavigationIssues(config, categories),
    [config, categories],
  );
  const issuesByItem = useMemo(() => {
    const result = new Map<string, StorefrontNavigationIssue[]>();
    for (const issue of localIssues) {
      const itemIssues = result.get(issue.itemId) ?? [];
      itemIssues.push(issue);
      result.set(issue.itemId, itemIssues);
    }
    return result;
  }, [localIssues]);
  const visibleItems = useMemo(() => config.items.filter((item) => item.visible), [config.items]);
  const hasInvalidLabels = config.items.some((item) => !item.label.trim());

  const updateItem = useCallback((
    itemId: string,
    update: (item: StorefrontNavigationConfigItem) => StorefrontNavigationConfigItem,
  ) => {
    setConfig((current) => ({
      ...current,
      items: current.items.map((item) => item.id === itemId ? update(item) : item),
    }));
    setError("");
  }, []);

  const moveItem = useCallback((from: number, to: number) => {
    setConfig((current) => ({ ...current, items: moveNavigationEntry(current.items, from, to) }));
  }, []);

  const removeItem = useCallback((itemId: string) => {
    setConfig((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== itemId),
    }));
    setExpandedItemId((current) => current === itemId ? null : current);
  }, []);

  const toggleExpanded = useCallback((itemId: string) => {
    setExpandedItemId((current) => current === itemId ? null : itemId);
  }, []);

  function addItem() {
    const firstCategory = categories.find((category) => category.isActive && category.parentId === null)
      ?? categories.find((category) => category.isActive);
    const id = newItemId();
    const item: StorefrontNavigationConfigItem = {
      id,
      label: firstCategory?.name ?? "New Menu Item",
      destination: firstCategory
        ? { type: "category", categoryId: firstCategory.id }
        : { type: "internal", key: "shop" },
      visible: true,
      highlighted: false,
      dropdownEnabled: false,
      childCategoryIds: [],
    };
    setConfig((current) => ({ ...current, items: [...current.items, item] }));
    setExpandedItemId(id);
  }

  async function save() {
    if (saving || localIssues.length > 0 || hasInvalidLabels || config.items.length === 0) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/storefront-navigation", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(errorPayload.error || "Unable to save storefront navigation.");
      }
      const data = await response.json() as { config?: StorefrontNavigationConfig };
      if (data.config) setConfig(data.config);
      setConfigured(true);
      setConfigurationError("");
      notifications.success("Store navigation saved across desktop, tablet and mobile.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to save storefront navigation.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function restoreDefaults() {
    if (!configured || saving) return;
    const confirmed = globalThis.confirm?.("Restore the canonical LAMPSI storefront menu? Your category and product data will not be changed.") ?? false;
    if (!confirmed) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/storefront-navigation", { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(errorPayload.error || "Unable to restore the default navigation.");
      }
      const data = await response.json() as { config?: StorefrontNavigationConfig };
      if (!data.config) throw new Error("Unable to restore the default navigation.");
      setConfig(data.config);
      setConfigured(false);
      setConfigurationError("");
      setExpandedItemId(null);
      notifications.success("Canonical navigation restored. Categories and products were unchanged.");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to restore the default navigation.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mb-8 min-w-0 border border-gray-200 bg-white" aria-labelledby="store-navigation-title">
      <div className="border-b border-gray-200 p-4 sm:p-6">
        <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="store-navigation-title" className="text-lg font-black text-gray-950">Store Navigation</h2>
              <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${configured ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                {configured ? "Custom menu active" : "Canonical default active"}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Manage the customer-facing header only. Labels, visibility and order do not rename categories, move products or change the category hierarchy.
            </p>
          </div>
          <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap">
            {configured && (
              <button type="button" onClick={() => void restoreDefaults()} disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 border border-gray-300 px-4 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50">
                <RotateCcw size={15} aria-hidden="true" /> Restore Default
              </button>
            )}
            <button type="button" onClick={addItem} disabled={config.items.length >= MAX_STOREFRONT_NAVIGATION_ITEMS} className="inline-flex min-h-11 items-center justify-center gap-2 border border-brand-black px-4 text-sm font-bold text-brand-black transition-colors hover:bg-gray-50 disabled:opacity-50">
              <Plus size={16} aria-hidden="true" /> Add Menu Item
            </button>
          </div>
        </div>

        {(configurationError || error) && (
          <div role="alert" className="mt-4 break-words border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {error || configurationError}
          </div>
        )}
      </div>

      <div className="min-w-0 border-b border-gray-200 bg-gray-50 px-4 py-4 sm:px-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gray-500">Order Preview</p>
        <div className="mt-2 flex max-w-full flex-wrap gap-2" aria-label="Visible storefront menu order">
          {visibleItems.length > 0 ? visibleItems.map((item) => (
            <span key={item.id} className={`max-w-full truncate border px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide ${item.highlighted ? "border-brand-pink bg-brand-pink/10 text-brand-pink" : "border-gray-300 bg-white text-gray-800"}`}>
              {item.label}
            </span>
          )) : <span className="text-sm text-gray-500">No menu items are currently visible.</span>}
        </div>
        <p className="mt-2 text-xs text-gray-500">Expand one item at a time to edit it. Mobile keeps every menu row stacked and touch-friendly.</p>
      </div>

      <div className="min-w-0 space-y-3 p-3 sm:p-6">
        {config.items.map((item, index) => (
          <NavigationItemCard
            key={item.id}
            item={item}
            index={index}
            totalItems={config.items.length}
            expanded={expandedItemId === item.id}
            categories={categories}
            categoryById={categoryById}
            childrenByParent={childrenByParent}
            issues={issuesByItem.get(item.id) ?? EMPTY_NAVIGATION_ISSUES}
            onToggleExpanded={toggleExpanded}
            onUpdate={updateItem}
            onMove={moveItem}
            onRemove={removeItem}
          />
        ))}

        {config.items.length === 0 && (
          <div className="border border-dashed border-gray-300 p-8 text-center">
            <p className="text-sm font-semibold text-gray-700">No configured menu items</p>
            <p className="mt-1 text-sm text-gray-500">Add at least one item before saving.</p>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3 border-t border-gray-200 bg-white p-4 sm:sticky sm:bottom-0 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className={`min-w-0 break-words text-sm ${localIssues.length > 0 || hasInvalidLabels ? "text-amber-800" : "text-gray-500"}`}>
          {hasInvalidLabels
            ? "Every menu item needs a customer label before saving."
            : localIssues.length > 0
              ? `${localIssues.length} issue${localIssues.length === 1 ? "" : "s"} must be resolved before saving.`
              : "Changes publish to every storefront navigation breakpoint together."}
        </p>
        <button type="button" onClick={() => void save()} disabled={saving || localIssues.length > 0 || hasInvalidLabels || config.items.length === 0} className="inline-flex min-h-11 w-full flex-shrink-0 items-center justify-center gap-2 bg-brand-black px-5 text-sm font-bold text-white transition-colors hover:bg-brand-pink disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
          <Save size={16} aria-hidden="true" /> {saving ? "Saving…" : "Save Store Navigation"}
        </button>
      </div>
    </section>
  );
}
