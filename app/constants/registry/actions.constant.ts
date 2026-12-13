import type { PlaygroundComponentMeta } from '~/types/playground.type'

export const ACTIONS_COMPONENTS: PlaygroundComponentMeta[] = [
  {
    id: 'btn',
    name: 'Btn',
    tag: '<Btn />',
    category: 'actions',
    categoryLabel: 'Actions',
    path: '/components/btn',
    description: 'Primary action trigger with built-in semantic presets, icons, loading indicators, and router navigation.',
    icon: 'i-material-symbols:smart-button',
    keywords: ['button', 'action', 'preset', 'confirmation', 'copy'],
    related: ['BtnConfirmation', 'CopyBtn'],
  },
  {
    id: 'button-group',
    name: 'ButtonGroup',
    tag: '<ButtonGroup />',
    category: 'actions',
    categoryLabel: 'Actions',
    path: '/components/button-group',
    description: 'Grouped pill or segmented button controls bound to a single active value.',
    icon: 'i-material-symbols:view-column-rounded',
    keywords: ['segmented', 'pill', 'toggle', 'group', 'buttons'],
  },
  {
    id: 'crud',
    name: 'CrudBtns',
    tag: '<CrudBtns />',
    category: 'actions',
    categoryLabel: 'Actions',
    path: '/components/crud',
    description: 'Standardized add, edit, save, archive, and delete action buttons with optional confirmation.',
    icon: 'i-material-symbols:edit-note-rounded',
    keywords: ['crud', 'add', 'save', 'delete', 'archive', 'edit'],
    related: ['CrudBtnAdd', 'CrudBtnSave', 'DeleteBtn', 'CrudBtnArchive', 'CrudEditBtn'],
  },
]
