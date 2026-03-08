const tauriApi = window.__TAURI__ && window.__TAURI__.tauri;
const invoke = tauriApi && typeof tauriApi.invoke === 'function'
    ? tauriApi.invoke
    : async () => {
        throw new Error('Tauri API not loaded. Run this app with "npm run dev" or as a built Tauri app.');
    };

// State
let state = {
    folders: [],
    notes: [],
    currentFolderId: null,
    currentNoteId: null,
    currentViewingNoteId: null,
    editingFolderId: null,
    selectedColor: '#ffffff',
    draggedNoteId: null,
    draggedNoteElement: null,
    suppressNoteClick: false,
    draggedFolderId: null,
    draggedFolderElement: null,
    suppressFolderClick: false,
    confirmResolver: null,
    theme: 'light'
};
let listenersBound = false;

// Initialize app
async function init() {
    applyTheme(loadThemePreference());
    setupEventListeners();

    try {
        if (!tauriApi) {
            alert('Tauri API not loaded. Run this app with "npm run dev" or as a built Tauri app.');
            renderFolders();
            renderNotes();
            return;
        }

        console.log('Initializing app...');
        const data = await invoke('get_all_data');
        console.log('Loaded data:', data);
        
        state.folders = data.folders || [];
        state.notes = data.notes || [];
        await ensureFolderPositions();
        await ensureNotePositions();
        
        renderFolders();
        
        const orderedFolders = getOrderedFolders();
        if (orderedFolders.length > 0) {
            selectFolder(orderedFolders[0].id);
        } else {
            renderNotes();
        }

        console.log('App initialized successfully');
    } catch (error) {
        console.error('Failed to initialize app:', error);
        alert('Failed to initialize app: ' + error);
        // Keep UI usable even if data loading fails.
        renderFolders();
        renderNotes();
    }
}

// Setup event listeners
function setupEventListeners() {
    if (listenersBound) return;
    listenersBound = true;

    // Folder modal
    document.getElementById('addFolderBtn').addEventListener('click', () => openFolderModal());
    document.getElementById('closeFolderModal').addEventListener('click', closeFolderModal);
    document.getElementById('cancelFolderBtn').addEventListener('click', closeFolderModal);
    document.getElementById('saveFolderBtn').addEventListener('click', saveFolder);
    document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);
    
    // Note modal
    document.getElementById('addNoteBtn').addEventListener('click', () => openNoteModal());
    document.getElementById('closeNoteModal').addEventListener('click', closeNoteModal);
    document.getElementById('cancelNoteBtn').addEventListener('click', closeNoteModal);
    document.getElementById('saveNoteBtn').addEventListener('click', saveNote);
    document.getElementById('insertImageBtn').addEventListener('click', insertImageIntoNote);
    
    // Note view modal
    document.getElementById('closeNoteViewModal').addEventListener('click', closeNoteViewModal);
    document.getElementById('closeNoteViewBtn').addEventListener('click', closeNoteViewModal);
    document.getElementById('editNoteFromViewBtn').addEventListener('click', editNoteFromView);
    
    // Confirm modal
    document.getElementById('closeConfirmModal').addEventListener('click', () => resolveConfirm(false));
    document.getElementById('cancelConfirmBtn').addEventListener('click', () => resolveConfirm(false));
    document.getElementById('proceedConfirmBtn').addEventListener('click', () => resolveConfirm(true));

    // View toggle
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.currentTarget.dataset.view;
            toggleView(view);
        });
    });
    
    // Color picker
    document.querySelectorAll('.color-option').forEach(option => {
        option.addEventListener('click', (e) => {
            const color = e.currentTarget.dataset.color;
            selectColor(color);
        });
    });
    updateColorOptionPreviews();

    // Folder list interactions (no inline handlers, release-safe)
    document.getElementById('foldersList').addEventListener('click', (e) => {
        const actionBtn = e.target.closest('.folder-action-btn');
        if (actionBtn) {
            const action = actionBtn.dataset.action;
            const folderId = actionBtn.dataset.folderId;
            if (!folderId) return;
            if (action === 'edit') {
                editFolder(folderId);
            } else if (action === 'delete') {
                deleteFolder(folderId);
            }
            return;
        }

        const folderItem = e.target.closest('.folder-item');
        if (!folderItem) return;
        if (state.draggedFolderId || state.suppressFolderClick) {
            state.suppressFolderClick = false;
            return;
        }
        const folderId = folderItem.dataset.folderId;
        if (folderId) selectFolder(folderId);
    });

    // Notes interactions (no inline handlers, release-safe)
    document.getElementById('notesGrid').addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.note-action-btn.delete');
        if (deleteBtn) {
            const noteId = deleteBtn.dataset.noteId;
            if (noteId) deleteNote(noteId);
            return;
        }

        const noteCard = e.target.closest('.note-card');
        if (!noteCard) return;
        const noteId = noteCard.dataset.noteId;
        if (noteId) onNoteCardClick(e, noteId);
    });
    
    // Close modal on backdrop click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                if (modal.id === 'confirmModal') {
                    resolveConfirm(false);
                } else {
                    modal.classList.remove('active');
                }
            }
        });
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeFolderModal();
            closeNoteModal();
            closeNoteViewModal();
            resolveConfirm(false);
        }
    });
}

// Folder functions
function renderFolders() {
    const container = document.getElementById('foldersList');
    const orderedFolders = getOrderedFolders();
    
    if (orderedFolders.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--color-text-tertiary);">
                <p style="font-size: 14px;">No folders yet</p>
                <small style="font-size: 12px;">Click + to create one</small>
            </div>
        `;
        return;
    }
    
    container.innerHTML = orderedFolders.map((folder) => `
        <div class="folder-item ${state.currentFolderId === folder.id ? 'active' : ''}" data-folder-id="${folder.id}">
            <span class="folder-name">${escapeHtml(folder.name)}</span>
            <div class="folder-actions">
                <span class="folder-drag-handle" title="Drag to reorder">::</span>
                <button class="folder-action-btn" data-action="edit" data-folder-id="${folder.id}" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M10 1L13 4L5 12H2V9L10 1Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
                <button class="folder-action-btn" data-action="delete" data-folder-id="${folder.id}" title="Delete">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M2 4H12M5 4V2H9V4M4 4V12H10V4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
            </div>
        </div>
    ` ).join('');
    setupFolderDragAndDrop();
}

function selectFolder(folderId) {
    state.currentFolderId = folderId;
    const folder = state.folders.find(f => f.id === folderId);
    
    if (!folder) return;
    
    document.getElementById('currentFolderName').textContent = folder.name;
    
    // Update view mode
    const viewMode = folder.view_mode || 'grid';
    toggleView(viewMode);
    
    renderFolders();
    renderNotes();
}

function getOrderedFolders() {
    return [...state.folders].sort((a, b) => {
        const posA = typeof a.position === 'number' ? a.position : 0;
        const posB = typeof b.position === 'number' ? b.position : 0;
        if (posA !== posB) return posA - posB;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });
}

function openFolderModal(folderId = null) {
    state.editingFolderId = folderId;
    
    const modal = document.getElementById('folderModal');
    const title = document.getElementById('folderModalTitle');
    const input = document.getElementById('folderNameInput');
    
    if (folderId) {
        const folder = state.folders.find(f => f.id === folderId);
        title.textContent = 'Edit Folder';
        input.value = folder.name;
    } else {
        title.textContent = 'New Folder';
        input.value = '';
    }
    
    modal.classList.add('active');
    input.focus();
}

function closeFolderModal() {
    document.getElementById('folderModal').classList.remove('active');
    state.editingFolderId = null;
}

async function saveFolder() {
    const name = document.getElementById('folderNameInput').value.trim();
    
    if (!name) {
        alert('Please enter a folder name');
        return;
    }
    
    try {
        if (state.editingFolderId) {
            const folder = state.folders.find(f => f.id === state.editingFolderId);
            folder.name = name;
            await invoke('update_folder', { folder });
        } else {
            const folder = {
                id: generateId(),
                name,
                view_mode: 'grid',
                position: getNextFolderPosition(),
                created_at: new Date().toISOString()
            };
            await invoke('create_folder', { folder });
            state.folders.push(folder);
            
            if (!state.currentFolderId) {
                selectFolder(folder.id);
            }
        }
        
        renderFolders();
        closeFolderModal();
    } catch (error) {
        console.error('Failed to save folder:', error);
        alert('Failed to save folder');
    }
}

function editFolder(folderId) {
    openFolderModal(folderId);
}

async function deleteFolder(folderId) {
    const folder = state.folders.find(f => f.id === folderId);
    const notesInFolder = state.notes.filter(n => n.folder_id === folderId);
    
    const message = notesInFolder.length > 0
        ? `Delete "${folder.name}" and its ${notesInFolder.length} note(s)?`
        : `Delete "${folder.name}"?`;
    
    const shouldDelete = await showConfirm(message);
    if (!shouldDelete) return;
    
    try {
        await invoke('delete_folder', { folderId });
        state.folders = state.folders.filter(f => f.id !== folderId);
        state.notes = state.notes.filter(n => n.folder_id !== folderId);
        
        if (state.currentFolderId === folderId) {
            const orderedFolders = getOrderedFolders();
            state.currentFolderId = orderedFolders.length > 0 ? orderedFolders[0].id : null;
            if (state.currentFolderId) {
                selectFolder(state.currentFolderId);
            } else {
                document.getElementById('currentFolderName').textContent = 'Select a folder';
                renderNotes();
            }
        }
        
        renderFolders();
    } catch (error) {
        console.error('Failed to delete folder:', error);
        alert('Failed to delete folder');
    }
}

function getNextFolderPosition() {
    if (state.folders.length === 0) return 1;
    return Math.max(...state.folders.map(f => (typeof f.position === 'number' ? f.position : 0))) + 1;
}

function setupFolderDragAndDrop() {
    const handles = document.querySelectorAll('.folder-drag-handle');
    handles.forEach((handle) => {
        handle.onpointerdown = onFolderPointerDown;
    });
}

function onFolderPointerDown(event) {
    const item = event.currentTarget.closest('.folder-item');
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    state.draggedFolderId = item.dataset.folderId;
    state.draggedFolderElement = item;
    state.suppressFolderClick = true;
    item.classList.add('dragging');
    document.addEventListener('pointermove', onFolderPointerMove);
    document.addEventListener('pointerup', onFolderPointerUp);
}

function onFolderPointerMove(event) {
    if (!state.draggedFolderElement) return;
    const overElement = document.elementFromPoint(event.clientX, event.clientY);
    const targetItem = overElement && overElement.closest ? overElement.closest('.folder-item') : null;
    if (!targetItem || targetItem === state.draggedFolderElement) return;

    const rect = targetItem.getBoundingClientRect();
    const insertBefore = event.clientY < rect.top + rect.height / 2;
    const parent = targetItem.parentElement;
    if (!parent) return;

    if (insertBefore) {
        parent.insertBefore(state.draggedFolderElement, targetItem);
    } else {
        parent.insertBefore(state.draggedFolderElement, targetItem.nextSibling);
    }
}

async function onFolderPointerUp() {
    document.removeEventListener('pointermove', onFolderPointerMove);
    document.removeEventListener('pointerup', onFolderPointerUp);
    if (state.draggedFolderElement) {
        state.draggedFolderElement.classList.remove('dragging');
    }

    await persistFolderOrderFromDom();

    setTimeout(() => {
        state.draggedFolderId = null;
        state.draggedFolderElement = null;
        state.suppressFolderClick = false;
    }, 40);
}

async function persistFolderOrderFromDom() {
    const ids = Array.from(document.querySelectorAll('.folder-item')).map(el => el.dataset.folderId).filter(Boolean);
    if (ids.length === 0) return;

    const now = new Date().toISOString();
    const ordered = ids.map(id => state.folders.find(folder => folder.id === id)).filter(Boolean);
    ordered.forEach((folder, idx) => {
        folder.position = idx + 1;
        folder.created_at = folder.created_at || now;
    });

    try {
        await Promise.all(ordered.map((folder) => invoke('update_folder', { folder })));
        renderFolders();
    } catch (error) {
        console.error('Failed to save folder order:', error);
        alert('Failed to save folder order');
        renderFolders();
    }
}

// Note functions
function renderNotes() {
    const grid = document.getElementById('notesGrid');
    const emptyState = document.getElementById('emptyState');
    
    if (!state.currentFolderId) {
        emptyState.style.display = 'flex';
        grid.style.display = 'none';
        return;
    }
    
    const folderNotes = getCurrentFolderNotes();
    
    document.getElementById('noteCount').textContent = 
        `${folderNotes.length} ${folderNotes.length === 1 ? 'note' : 'notes'}`;
    
    if (folderNotes.length === 0) {
        emptyState.style.display = 'flex';
        grid.style.display = 'none';
        return;
    }
    
    emptyState.style.display = 'none';
    grid.style.display = 'grid';
    
    grid.innerHTML = folderNotes.map(note => `
        <div class="note-card" data-note-id="${note.id}" style="background: ${getDisplayNoteColor(note.background_color)}">
            <div class="note-header">
                <h3 class="note-title">${escapeHtml(note.title) || 'Untitled'}</h3>
                <div class="note-actions">
                    <span class="note-drag-handle" title="Drag to reorder">⋮⋮</span>
                    <button class="note-action-btn delete" data-note-id="${note.id}" title="Delete">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                            <path d="M2 4H12M5 4V2H9V4M4 4V12H10V4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="note-content">${renderMarkdown(note.content)}</div>
            <div class="note-meta">${formatDate(note.updated_at)}</div>
        </div>
    ` ).join('');

    setupNoteDragAndDrop();
}

function openNoteModal(noteId = null) {
    if (!state.currentFolderId) {
        alert('Please select a folder first');
        return;
    }
    
    state.currentNoteId = noteId;
    
    const modal = document.getElementById('noteModal');
    const title = document.getElementById('noteModalTitle');
    const titleInput = document.getElementById('noteTitleInput');
    const contentInput = document.getElementById('noteContentInput');
    
    if (noteId) {
        const note = state.notes.find(n => n.id === noteId);
        title.textContent = 'Edit Note';
        titleInput.value = note.title;
        contentInput.value = note.content;
        selectColor(note.background_color);
    } else {
        title.textContent = 'New Note';
        titleInput.value = '';
        contentInput.value = '';
        selectColor('#ffffff');
    }
    
    modal.classList.add('active');
    titleInput.focus();
}

function closeNoteModal() {
    document.getElementById('noteModal').classList.remove('active');
    state.currentNoteId = null;
}

function openNoteViewModal(noteId) {
    const note = state.notes.find(n => n.id === noteId);
    if (!note) return;

    state.currentViewingNoteId = noteId;
    document.getElementById('noteViewTitle').textContent = note.title || 'Untitled';
    document.getElementById('noteViewContent').innerHTML = renderMarkdown(note.content || '');
    document.getElementById('noteViewMeta').textContent = `Updated ${formatDate(note.updated_at)}`;
    document.getElementById('noteViewModal').classList.add('active');
}

function closeNoteViewModal() {
    document.getElementById('noteViewModal').classList.remove('active');
    state.currentViewingNoteId = null;
}

function editNoteFromView() {
    if (!state.currentViewingNoteId) return;
    const noteId = state.currentViewingNoteId;
    closeNoteViewModal();
    openNoteModal(noteId);
}

async function insertImageIntoNote() {
    const dialogApi = window.__TAURI__ && window.__TAURI__.dialog;
    if (!dialogApi || typeof dialogApi.open !== 'function') {
        alert('File picker is not available in this environment.');
        return;
    }

    try {
        const selected = await dialogApi.open({
            multiple: false,
            filters: [
                { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] }
            ]
        });

        if (!selected || Array.isArray(selected)) return;

        const savedPath = await invoke('save_note_image', { sourcePath: selected });
        const fileName = String(savedPath).split(/[/\\]/).pop() || 'image';
        const markdown = `\n![${fileName}](local://${encodeURIComponent(savedPath)}){width=80%}\n`;
        insertTextAtCursor(document.getElementById('noteContentInput'), markdown);
    } catch (error) {
        console.error('Failed to insert image:', error);
        alert(`Failed to insert image: ${error}`);
    }
}

function insertTextAtCursor(textarea, text) {
    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const current = textarea.value;
    textarea.value = current.slice(0, start) + text + current.slice(end);
    const nextPos = start + text.length;
    textarea.selectionStart = nextPos;
    textarea.selectionEnd = nextPos;
    textarea.focus();
}

async function saveNote() {
    const title = document.getElementById('noteTitleInput').value.trim();
    const content = document.getElementById('noteContentInput').value.trim();
    
    if (!title && !content) {
        alert('Please enter a title or content');
        return;
    }
    
    try {
        const now = new Date().toISOString();
        
        if (state.currentNoteId) {
            const note = state.notes.find(n => n.id === state.currentNoteId);
            note.title = title;
            note.content = content;
            note.background_color = state.selectedColor;
            note.updated_at = now;
            if (typeof note.position !== 'number') {
                note.position = getNextNotePosition();
            }
            await invoke('update_note', { note });
        } else {
            const note = {
                id: generateId(),
                folder_id: state.currentFolderId,
                title,
                content,
                background_color: state.selectedColor,
                position: getNextNotePosition(),
                created_at: now,
                updated_at: now
            };
            await invoke('create_note', { note });
            state.notes.push(note);
        }
        
        renderNotes();
        closeNoteModal();
    } catch (error) {
        console.error('Failed to save note:', error);
        alert('Failed to save note');
    }
}

function editNote(noteId) {
    openNoteModal(noteId);
}

async function deleteNote(noteId) {
    const note = state.notes.find(n => n.id === noteId);
    
    const shouldDelete = await showConfirm(`Delete "${note.title || 'Untitled'}"?`);
    if (!shouldDelete) return;
    
    try {
        await invoke('delete_note', { noteId });
        state.notes = state.notes.filter(n => n.id !== noteId);
        renderNotes();
    } catch (error) {
        console.error('Failed to delete note:', error);
        alert('Failed to delete note');
    }
}

function onNoteCardClick(event, noteId) {
    if (event.target.closest('a')) return;
    if (state.draggedNoteId || state.suppressNoteClick) {
        state.suppressNoteClick = false;
        return;
    }
    openNoteViewModal(noteId);
}

function getCurrentFolderNotes() {
    return state.notes
        .filter(n => n.folder_id === state.currentFolderId)
        .sort((a, b) => {
            const posA = typeof a.position === 'number' ? a.position : 0;
            const posB = typeof b.position === 'number' ? b.position : 0;
            if (posA !== posB) return posA - posB;
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        });
}

function getNextNotePosition() {
    const folderNotes = state.notes.filter(n => n.folder_id === state.currentFolderId);
    if (folderNotes.length === 0) return 1;
    return Math.max(...folderNotes.map(n => (typeof n.position === 'number' ? n.position : 0))) + 1;
}

function setupNoteDragAndDrop() {
    const handles = document.querySelectorAll('.note-drag-handle');
    handles.forEach((handle) => {
        handle.onpointerdown = onNotePointerDown;
    });
}

function onNotePointerDown(event) {
    const card = event.currentTarget.closest('.note-card');
    if (!card) return;

    event.preventDefault();
    event.stopPropagation();
    const noteId = card.dataset.noteId;
    state.draggedNoteId = noteId;
    state.draggedNoteElement = card;
    state.suppressNoteClick = true;
    card.classList.add('dragging');
    document.addEventListener('pointermove', onNotePointerMove);
    document.addEventListener('pointerup', onNotePointerUp);
}

function onNotePointerMove(event) {
    if (!state.draggedNoteElement) return;
    const overElement = document.elementFromPoint(event.clientX, event.clientY);
    const targetCard = overElement && overElement.closest ? overElement.closest('.note-card') : null;
    if (!targetCard || targetCard === state.draggedNoteElement) return;

    const rect = targetCard.getBoundingClientRect();
    const parent = targetCard.parentElement;
    if (!parent) return;

    const columns = getComputedStyle(parent).gridTemplateColumns.split(' ').filter(Boolean).length;
    const isMultiColumnGrid = columns > 1 && !parent.classList.contains('list-view');
    const insertBefore = isMultiColumnGrid
        ? event.clientX < rect.left + rect.width / 2
        : event.clientY < rect.top + rect.height / 2;

    if (insertBefore) {
        parent.insertBefore(state.draggedNoteElement, targetCard);
    } else {
        parent.insertBefore(state.draggedNoteElement, targetCard.nextSibling);
    }
}

async function onNotePointerUp() {
    document.removeEventListener('pointermove', onNotePointerMove);
    document.removeEventListener('pointerup', onNotePointerUp);

    if (state.draggedNoteElement) {
        state.draggedNoteElement.classList.remove('dragging');
    }

    await persistNoteOrderFromDom();

    setTimeout(() => {
        state.draggedNoteId = null;
        state.draggedNoteElement = null;
        state.suppressNoteClick = false;
    }, 40);
}

async function persistNoteOrderFromDom() {
    const ids = Array.from(document.querySelectorAll('.note-card')).map(el => el.dataset.noteId).filter(Boolean);
    if (ids.length === 0) return;

    const now = new Date().toISOString();
    const ordered = ids.map(id => state.notes.find(note => note.id === id)).filter(Boolean);
    ordered.forEach((note, idx) => {
        note.position = idx + 1;
        note.updated_at = now;
    });

    try {
        await Promise.all(ordered.map((note) => invoke('update_note', { note })));
    } catch (error) {
        console.error('Failed to save note order:', error);
        alert('Failed to save note order');
        renderNotes();
    }
}

async function ensureNotePositions() {
    const updates = [];
    const byFolder = new Map();

    state.notes.forEach((note) => {
        if (!byFolder.has(note.folder_id)) {
            byFolder.set(note.folder_id, []);
        }
        byFolder.get(note.folder_id).push(note);
    });

    byFolder.forEach((notes) => {
        notes.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        notes.forEach((note, index) => {
            if (typeof note.position !== 'number' || !Number.isFinite(note.position) || note.position <= 0) {
                note.position = index + 1;
                updates.push(note);
            }
        });
    });

    if (updates.length === 0) return;

    try {
        await Promise.all(updates.map((note) => invoke('update_note', { note })));
    } catch (error) {
        console.error('Failed to normalize note positions:', error);
    }
}

async function ensureFolderPositions() {
    const ordered = getOrderedFolders();
    const updates = [];
    ordered.forEach((folder, idx) => {
        const expected = idx + 1;
        if (typeof folder.position !== 'number' || !Number.isFinite(folder.position) || folder.position !== expected) {
            folder.position = expected;
            updates.push(folder);
        }
    });

    if (updates.length === 0) return;
    try {
        await Promise.all(updates.map((folder) => invoke('update_folder', { folder })));
    } catch (error) {
        console.error('Failed to normalize folder positions:', error);
    }
}

function showConfirm(message, title = 'Confirm Delete') {
    const modal = document.getElementById('confirmModal');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    modal.classList.add('active');

    return new Promise((resolve) => {
        state.confirmResolver = resolve;
    });
}

function resolveConfirm(confirmed) {
    const modal = document.getElementById('confirmModal');
    if (!modal.classList.contains('active')) return;
    modal.classList.remove('active');
    if (state.confirmResolver) {
        state.confirmResolver(confirmed);
        state.confirmResolver = null;
    }
}

// View toggle
async function toggleView(view) {
    const buttons = document.querySelectorAll('.view-btn');
    buttons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === view);
    });
    
    const grid = document.getElementById('notesGrid');
    grid.classList.toggle('list-view', view === 'list');
    
    // Update folder view mode
    if (state.currentFolderId) {
        const folder = state.folders.find(f => f.id === state.currentFolderId);
        if (folder && folder.view_mode !== view) {
            folder.view_mode = view;
            try {
                await invoke('update_folder', { folder });
            } catch (error) {
                console.error('Failed to update view mode:', error);
            }
        }
    }
}

// Color picker
function selectColor(color) {
    state.selectedColor = color;
    document.querySelectorAll('.color-option').forEach(option => {
        option.classList.toggle('selected', option.dataset.color === color);
    });
}

function loadThemePreference() {
    const saved = localStorage.getItem('notes.theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
}

function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('notes.theme', state.theme);
    updateColorOptionPreviews();
    renderNotes();
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
        btn.title = state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    }
}

function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

// Utilities
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function renderMarkdown(text) {
    const escaped = escapeHtml(text || '');
    const lines = escaped.split('\n');
    let html = '';
    let inUl = false;
    let inOl = false;
    let inCode = false;

    const closeLists = () => {
        if (inUl) {
            html += '</ul>';
            inUl = false;
        }
        if (inOl) {
            html += '</ol>';
            inOl = false;
        }
    };

    const normalizeImageSrc = (url) => {
        if (!url) return '';
        if (url.startsWith('local://')) {
            const encodedPath = url.slice('local://'.length);
            let filePath = encodedPath;
            try {
                filePath = decodeURIComponent(encodedPath);
            } catch (error) {
                // ignore decode error and fallback to raw value
            }
            const convertFileSrc = window.__TAURI__
                && window.__TAURI__.tauri
                && window.__TAURI__.tauri.convertFileSrc;
            if (typeof convertFileSrc === 'function') {
                return convertFileSrc(filePath);
            }
            return filePath;
        }
        return url;
    };

    const parseImageSize = (sizeSpec) => {
        if (!sizeSpec) return { width: '', height: '' };
        const normalized = sizeSpec
            .replace(/[{},]/g, ' ')
            .replace(/=/g, ':')
            .trim();

        const widthMatch = normalized.match(/width\s*:\s*([0-9]+(?:px|%)?)/i);
        const heightMatch = normalized.match(/height\s*:\s*([0-9]+(?:px|%)?)/i);

        const normalizeValue = (value) => {
            if (!value) return '';
            if (/^\d+$/.test(value)) return `${value}px`;
            if (/^\d+(px|%)$/i.test(value)) return value.toLowerCase();
            return '';
        };

        return {
            width: normalizeValue(widthMatch ? widthMatch[1] : ''),
            height: normalizeValue(heightMatch ? heightMatch[1] : '')
        };
    };

    const inline = (line) => line
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/~~([^~]+)~~/g, '<del>$1</del>')
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)(\{[^}]+\})?/g, (match, alt, url, sizeSpec) => {
            const src = escapeHtml(normalizeImageSrc(url));
            const size = parseImageSize(sizeSpec || '');
            const styleParts = [];
            if (size.width) styleParts.push(`width:${size.width}`);
            if (size.height) styleParts.push(`height:${size.height}`);
            const styleAttr = styleParts.length > 0 ? ` style="${styleParts.join(';')}"` : '';
            return `<img src="${src}" alt="${alt}" loading="lazy"${styleAttr} />`;
        })
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    for (const rawLine of lines) {
        const line = rawLine.trimEnd();

        if (line.startsWith('```')) {
            closeLists();
            if (!inCode) {
                html += '<pre><code>';
                inCode = true;
            } else {
                html += '</code></pre>';
                inCode = false;
            }
            continue;
        }

        if (inCode) {
            html += `${line}\n`;
            continue;
        }

        if (!line.trim()) {
            closeLists();
            continue;
        }

        if (/^([-*_])(?:\s*\1){2,}$/.test(line.trim())) {
            closeLists();
            html += '<hr>';
            continue;
        }

        const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
        if (headingMatch) {
            closeLists();
            const level = headingMatch[1].length;
            html += `<h${level}>${inline(headingMatch[2])}</h${level}>`;
            continue;
        }

        const quoteMatch = line.match(/^>\s?(.*)$/);
        if (quoteMatch) {
            closeLists();
            html += `<blockquote>${inline(quoteMatch[1])}</blockquote>`;
            continue;
        }

        const ulMatch = line.match(/^[-*]\s+(.*)$/);
        if (ulMatch) {
            if (!inUl) {
                closeLists();
                html += '<ul>';
                inUl = true;
            }
            html += `<li>${inline(ulMatch[1])}</li>`;
            continue;
        }

        const olMatch = line.match(/^\d+\.\s+(.*)$/);
        if (olMatch) {
            if (!inOl) {
                closeLists();
                html += '<ol>';
                inOl = true;
            }
            html += `<li>${inline(olMatch[1])}</li>`;
            continue;
        }

        closeLists();
        html += `<p>${inline(line)}</p>`;
    }

    closeLists();
    if (inCode) html += '</code></pre>';
    return html;
}

function updateColorOptionPreviews() {
    document.querySelectorAll('.color-option').forEach((option) => {
        const baseColor = option.dataset.color || '#ffffff';
        const darkColor = toDarkThemeTone(baseColor);
        option.style.backgroundImage = `linear-gradient(90deg, ${baseColor} 0 50%, ${darkColor} 50% 100%)`;
        option.style.backgroundColor = baseColor;
    });
}

function getDisplayNoteColor(baseColor) {
    if (state.theme === 'dark') return toDarkThemeTone(baseColor);
    return baseColor;
}

function toDarkThemeTone(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    // Blend with a dark base to keep hue identity while fitting dark mode.
    const darkBase = { r: 18, g: 18, b: 20 };
    const blend = (channel) => Math.round(rgb[channel] * 0.55 + darkBase[channel] * 0.45);
    return rgbToHex(blend('r'), blend('g'), blend('b'));
}

function hexToRgb(hex) {
    const clean = String(hex || '').trim().replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return {
        r: parseInt(clean.slice(0, 2), 16),
        g: parseInt(clean.slice(2, 4), 16),
        b: parseInt(clean.slice(4, 6), 16)
    };
}

function rgbToHex(r, g, b) {
    const clamp = (n) => {
        const v = Number(n);
        if (!Number.isFinite(v)) return 0;
        return Math.max(0, Math.min(255, Math.round(v)));
    };
    return `#${[clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    
    return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
}

// Initialize on load
window.addEventListener('DOMContentLoaded', init);

// Expose functions to global scope for inline event handlers
window.selectFolder = selectFolder;
window.editFolder = editFolder;
window.deleteFolder = deleteFolder;
window.editNote = editNote;
window.deleteNote = deleteNote;

