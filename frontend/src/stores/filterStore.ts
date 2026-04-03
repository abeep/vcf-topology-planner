import { create } from 'zustand';

// Component type categories
export const COMPONENT_CATEGORIES = {
  MANAGEMENT: {
    id: 'management',
    label: 'Management',
    types: ['management-domain', 'sddc-manager', 'vcenter', 'nsx-manager', 'vcf-operations']
  },
  WORKLOAD: {
    id: 'workload',
    label: 'Workload',
    types: ['workload-domain', 'nsx-edge']
  },
  PHYSICAL_INFRASTRUCTURE: {
    id: 'physical_infra',
    label: 'Physical Infrastructure',
    types: ['datacenter', 'cluster', 'host', 'esxi-host']
  },
  VCF_OPERATIONS: {
    id: 'vcf_ops',
    label: 'VCF Operations',
    types: ['vcf-operations']
  },
  LICENSING: {
    id: 'licensing',
    label: 'Licensing',
    types: ['license-server']
  },
  NETWORKING: {
    id: 'networking',
    label: 'Networking',
    types: ['nsx-manager', 'nsx-edge']
  },
  APPLICATIONS: {
    id: 'applications',
    label: 'Applications',
    types: ['virtual-machine', 'application-group']
  }
};

export const ALL_COMPONENT_TYPES = Object.values(COMPONENT_CATEGORIES).flatMap(cat => cat.types);

// Relationship edge types
export const RELATIONSHIP_EDGE_TYPES = {
  MANAGES: 'manages',
  LICENSED_BY: 'licensed_by',
  MEMBERS_OF: 'members_of',
  ROUTES_THROUGH: 'routes_through',
  CONTAINS: 'contains',
  DATA_PATH: 'dataPath',
  STORAGE_PATH: 'storagePath',
  MGMT_PATH: 'mgmtPath'
};

export interface FilterState {
  planId: string | null;
  visibleComponentTypes: Set<string>;
  visibleEdgeTypes: Set<string>;
  searchTerm: string;
  highlightedNodeIds: Set<string>;
  isMinimized: boolean;
  panelPosition: { x: number; y: number };
  panelSize: { width: number; height: number };
  savedPresets: Record<string, SavedPreset>;
  currentPresetName: string | null;
}

export interface SavedPreset {
  name: string;
  visibleComponentTypes: string[];
  visibleEdgeTypes: string[];
  createdAt: number;
}

interface FilterStoreActions {
  setPlanId: (planId: string | null) => void;
  toggleComponentType: (type: string) => void;
  toggleComponentCategory: (categoryId: string) => void;
  setAllComponentTypesVisible: () => void;
  setAllComponentTypesHidden: () => void;
  toggleEdgeType: (type: string) => void;
  setSearchTerm: (term: string) => void;
  setHighlightedNodeIds: (ids: Set<string>) => void;
  toggleMinimized: () => void;
  updatePanelPosition: (x: number, y: number) => void;
  updatePanelSize: (width: number, height: number) => void;
  savePreset: (name: string) => void;
  loadPreset: (name: string) => void;
  deletePreset: (name: string) => void;
  reset: () => void;
  loadFromLocalStorage: (planId: string) => void;
}

const STORAGE_KEY_PREFIX = 'vcf-topology.componentFilters';

const getStorageKey = (planId: string | null) => 
  planId ? `${STORAGE_KEY_PREFIX}.${planId}` : STORAGE_KEY_PREFIX;

const saveToLocalStorage = (state: FilterState) => {
  if (!state.planId) return;
  const key = getStorageKey(state.planId);
  const serializable = {
    visibleComponentTypes: Array.from(state.visibleComponentTypes),
    visibleEdgeTypes: Array.from(state.visibleEdgeTypes),
    searchTerm: state.searchTerm,
    isMinimized: state.isMinimized,
    panelPosition: state.panelPosition,
    panelSize: state.panelSize,
    savedPresets: state.savedPresets,
    currentPresetName: state.currentPresetName,
  };
  try {
    localStorage.setItem(key, JSON.stringify(serializable));
  } catch (error) {
    console.error('Failed to save filter state to localStorage:', error);
  }
};

const loadFromLocalStorage = (planId: string): Partial<FilterState> | null => {
  const key = getStorageKey(planId);
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return {
      visibleComponentTypes: new Set(
        parsed.visibleComponentTypes && parsed.visibleComponentTypes.length > 0
          ? parsed.visibleComponentTypes
          : ALL_COMPONENT_TYPES
      ),
      visibleEdgeTypes: new Set(
        parsed.visibleEdgeTypes && parsed.visibleEdgeTypes.length > 0
          ? parsed.visibleEdgeTypes
          : Object.values(RELATIONSHIP_EDGE_TYPES)
      ),
      searchTerm: parsed.searchTerm || '',
      isMinimized: parsed.isMinimized || false,
      panelPosition: parsed.panelPosition || { x: 20, y: 20 },
      panelSize: parsed.panelSize || { width: 300, height: 500 },
      savedPresets: parsed.savedPresets || {},
      currentPresetName: parsed.currentPresetName || null,
    };
  } catch (error) {
    console.error('Failed to load filter state from localStorage:', error);
    return null;
  }
};

const createInitialState = (): FilterState => ({
  planId: null,
  visibleComponentTypes: new Set(ALL_COMPONENT_TYPES),
  visibleEdgeTypes: new Set(Object.values(RELATIONSHIP_EDGE_TYPES)),
  searchTerm: '',
  highlightedNodeIds: new Set(),
  isMinimized: false,
  panelPosition: { x: 20, y: 20 },
  panelSize: { width: 300, height: 500 },
  savedPresets: {},
  currentPresetName: null,
});

export const useFilterStore = create<FilterState & FilterStoreActions>((set, get) => ({
  ...createInitialState(),

  setPlanId: (planId: string | null) => {
    const state = get();
    if (state.planId === planId) return;
    
    // Save current state before switching plans
    if (state.planId) saveToLocalStorage(state);
    
    // Load new plan's state
    const loaded = planId ? loadFromLocalStorage(planId) : null;
    set({
      planId,
      ...loaded,
    });
  },

  toggleComponentType: (type: string) =>
    set((state) => {
      const next = new Set(state.visibleComponentTypes);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      const newState = { visibleComponentTypes: next };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  toggleComponentCategory: (categoryId: string) =>
    set((state) => {
      const category = Object.values(COMPONENT_CATEGORIES).find(c => c.id === categoryId);
      if (!category) return {};

      const next = new Set(state.visibleComponentTypes);
      const allCategoryTypesVisible = category.types.every(t => next.has(t));

      if (allCategoryTypesVisible) {
        category.types.forEach(t => next.delete(t));
      } else {
        category.types.forEach(t => next.add(t));
      }

      const newState = { visibleComponentTypes: next };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  setAllComponentTypesVisible: () =>
    set((state) => {
      const newState: Partial<FilterState & FilterStoreActions> = { visibleComponentTypes: new Set(ALL_COMPONENT_TYPES) };
      saveToLocalStorage({ ...state, ...newState } as any);
      return newState;
    }),

  setAllComponentTypesHidden: () =>
    set((state) => {
      const newState: Partial<FilterState & FilterStoreActions> = { visibleComponentTypes: new Set() };
      saveToLocalStorage({ ...state, ...newState } as any);
      return newState;
    }),

  toggleEdgeType: (type: string) =>
    set((state) => {
      const next = new Set(state.visibleEdgeTypes);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      const newState = { visibleEdgeTypes: next };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  setSearchTerm: (term: string) =>
    set((state) => {
      const newState = { searchTerm: term };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  setHighlightedNodeIds: (ids: Set<string>) =>
    set({ highlightedNodeIds: ids }),

  toggleMinimized: () =>
    set((state) => {
      const newState = { isMinimized: !state.isMinimized };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  updatePanelPosition: (x: number, y: number) =>
    set((state) => {
      const newState = { panelPosition: { x, y } };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  updatePanelSize: (width: number, height: number) =>
    set((state) => {
      const newState = { panelSize: { width, height } };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  savePreset: (name: string) =>
    set((state) => {
      const newPresets = {
        ...state.savedPresets,
        [name]: {
          name,
          visibleComponentTypes: Array.from(state.visibleComponentTypes),
          visibleEdgeTypes: Array.from(state.visibleEdgeTypes),
          createdAt: Date.now(),
        },
      };
      const newState = { savedPresets: newPresets, currentPresetName: name };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  loadPreset: (name: string) =>
    set((state) => {
      const preset = state.savedPresets[name];
      if (!preset) return {};
      const newState = {
        visibleComponentTypes: new Set(preset.visibleComponentTypes),
        visibleEdgeTypes: new Set(preset.visibleEdgeTypes),
        currentPresetName: name,
      };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  deletePreset: (name: string) =>
    set((state) => {
      const newPresets = { ...state.savedPresets };
      delete newPresets[name];
      const newState = {
        savedPresets: newPresets,
        currentPresetName: state.currentPresetName === name ? null : state.currentPresetName,
      };
      saveToLocalStorage({ ...state, ...newState });
      return newState;
    }),

  reset: () => {
    const newState = createInitialState();
    set(newState);
    const { planId } = get();
    if (planId) saveToLocalStorage({ ...newState, planId });
  },

  loadFromLocalStorage: (planId: string) => {
    const loaded = loadFromLocalStorage(planId);
    if (loaded) {
      set({ planId, ...loaded });
    } else {
      set({ ...createInitialState(), planId });
    }
  },
}));
