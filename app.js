/* ╔══════════════════════════════════════════════════════════╗
   ║  Canelo Sweet — Sistema de Gestión Completo             ║
   ║  Version 3.0                                            ║
   ║                                                         ║
   ║  MÓDULOS:                                               ║
   ║  1. Dashboard - Estadísticas generales                  ║
   ║  2. Calculadora - Costos de recetas (original)          ║
   ║  3. Inventario - Gestión de ingredientes                ║
   ║  4. Mis Recetas - Catálogo visual                       ║
   ║  5. Clientes - Base de datos                            ║
   ║  6. Pedidos - Gestión con estados                       ║
   ║  7. Finanzas - Resumen financiero                       ║
   ╚══════════════════════════════════════════════════════════╝ */

/* ═══════════════════════════════════════════════════════════
   SECURITY & PERFORMANCE UTILITIES
   ═══════════════════════════════════════════════════════════ */
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function debounce(fn, delay = 200) {
    let timer = null;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

/* ═══════════════════════════════════════════════════════════
   STORAGE KEYS
   ═══════════════════════════════════════════════════════════ */
const STORAGE_KEY = 'sweetcalc_recipes_v2';
const DRAFT_KEY = 'sweetcalc_draft';
const INVOICE_COUNTER_KEY = 'sweetcalc_invoice_counter';
const INVENTORY_KEY = 'sweetcalc_inventory';
const CLIENTS_KEY = 'sweetcalc_clients';
const ORDERS_KEY = 'sweetcalc_orders';
const QUOTES_KEY = 'sweetcalc_quotes_v1';
const INGREDIENT_LISTS_KEY = 'sweetcalc_ingredient_lists_v1';
const WHITELIST_KEY = 'sweetcalc_whitelist';

// Local storage whitelist fallback cache
let authorizedUsers = ["luisanadonquis2002@gmail.com"];
try {
    const cachedWhitelist = localStorage.getItem(WHITELIST_KEY);
    if (cachedWhitelist) {
        authorizedUsers = JSON.parse(cachedWhitelist);
        if (!Array.isArray(authorizedUsers) || authorizedUsers.length === 0) {
            authorizedUsers = ["luisanadonquis2002@gmail.com"];
        }
    }
} catch (e) {
    authorizedUsers = ["luisanadonquis2002@gmail.com"];
}

/* ═══════════════════════════════════════════════════════════
   FIREBASE CONFIGURATION & STATE
   ═══════════════════════════════════════════════════════════ */
const firebaseConfig = {
  apiKey: "AIzaSyCuexR1BsOUmRoebJVPUJv-EwmKBDDcDJ8",
  authDomain: "canelo-sweet.firebaseapp.com",
  projectId: "canelo-sweet",
  storageBucket: "canelo-sweet.firebasestorage.app",
  messagingSenderId: "274360938009",
  appId: "1:274360938009:web:d09c72a2e29cd905390488",
  measurementId: "G-61R3LHW8G3"
};

// Modo de pruebas: mantener en false en producción para exigir autenticación
const DISABLE_LOGIN_FOR_TESTING = false;

let useFirebase = false;
let db = null;
let firestoreUnsubscribes = [];
let whitelistUnsubscribe = null;

let localRecipes = [];
let localInventory = [];
let localClients = [];
let localOrders = [];
let localQuotes = [];
let localIngredientLists = [];

let currentUser = null;
let biometricCredentialId = localStorage.getItem('sweetcalc_biometric_cred_id') || null;
let biometricsLockEnabled = localStorage.getItem('sweetcalc_biometrics_lock') === 'true';
let notificationsEnabled = localStorage.getItem('sweetcalc_notifications_enabled') === 'true';
let notificationAdvance = localStorage.getItem('sweetcalc_notification_advance') || 'today';
let lastActivityTime = Date.now();
let appLocked = false;

function updateConnectionBadge() {
    const badge = document.getElementById('connection-status');
    if (!badge) return;
    if (DISABLE_LOGIN_FOR_TESTING) {
        badge.className = 'connection-status-badge status-local';
        badge.innerHTML = '<i class="ri-flask-line"></i> Modo Pruebas (Sin Login)';
        return;
    }
    if (useFirebase && currentUser) {
        badge.className = 'connection-status-badge status-cloud';
        badge.innerHTML = '<i class="ri-cloud-line"></i> Nube Sincronizada';
    } else {
        badge.className = 'connection-status-badge status-local';
        badge.innerHTML = '<i class="ri-database-2-line"></i> Modo Local';
    }
}

function getLocalRecipes() {
    try {
        const val = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}
function getLocalInventory() {
    try {
        const val = JSON.parse(localStorage.getItem(INVENTORY_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}
function getLocalClients() {
    try {
        const val = JSON.parse(localStorage.getItem(CLIENTS_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}
function getLocalOrders() {
    try {
        const val = JSON.parse(localStorage.getItem(ORDERS_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}
function getLocalQuotes() {
    try {
        const val = JSON.parse(localStorage.getItem(QUOTES_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}
function getLocalIngredientLists() {
    try {
        const val = JSON.parse(localStorage.getItem(INGREDIENT_LISTS_KEY));
        return Array.isArray(val) ? val : [];
    } catch { return []; }
}

function loadLocalData() {
    localRecipes = getLocalRecipes();
    localInventory = getLocalInventory();
    localClients = getLocalClients();
    localOrders = getLocalOrders();
    localQuotes = getLocalQuotes();
    localIngredientLists = getLocalIngredientLists();
    updateSavedQuotesBadge();
    refreshClientsDatalist();
}

function stopFirestoreSync() {
    firestoreUnsubscribes.forEach(unsub => {
        try { if (typeof unsub === 'function') unsub(); } catch (_) {}
    });
    firestoreUnsubscribes = [];
    if (whitelistUnsubscribe) {
        try { whitelistUnsubscribe(); } catch (_) {}
        whitelistUnsubscribe = null;
    }
}

function initFirebase() {
    // Check if configuration has been completed by the user
    const isConfigValid = firebaseConfig && 
                          firebaseConfig.apiKey && 
                          firebaseConfig.apiKey !== "YOUR_API_KEY_HERE" && 
                          firebaseConfig.apiKey.trim() !== "";
    
    // First, do an optimistic render of local data
    loadLocalData();
    
    if (!isConfigValid) {
        console.log("Firebase no configurado. Iniciando en Modo Local.");
        useFirebase = false;
        setTimeout(updateConnectionBadge, 100);
        renderWhitelistUsersList();
        return;
    }

    try {
        if (typeof firebase === 'undefined') {
            console.warn("Librería de Firebase no cargada. Iniciando en Modo Local.");
            useFirebase = false;
            setTimeout(updateConnectionBadge, 100);
            renderWhitelistUsersList();
            return;
        }
        
        firebase.initializeApp(firebaseConfig);
        db = firebase.firestore();
        useFirebase = true;
        
        // Notice: do NOT attach Firestore sync until user is authenticated
        // to avoid permission denied errors
        setTimeout(updateConnectionBadge, 100);
        renderWhitelistUsersList();
        console.log("Firebase inicializado correctamente.");
    } catch (error) {
        console.error("Error al inicializar Firebase. Volviendo a Modo Local:", error);
        useFirebase = false;
        setTimeout(updateConnectionBadge, 100);
        renderWhitelistUsersList();
    }
}

function setupFirestoreSync() {
    stopFirestoreSync();
    if (!useFirebase || !db || !currentUser) {
        updateConnectionBadge();
        return;
    }
    updateConnectionBadge();

    try {
        // 1. Recipes sync
        const unsubRecipes = db.collection("recipes").onSnapshot(snapshot => {
            localRecipes = [];
            snapshot.forEach(doc => {
                localRecipes.push(doc.data());
            });
            refreshCurrentView();
        }, error => {
            console.warn("Sincronización de recetas en espera de permisos:", error.message);
            loadLocalData();
            refreshCurrentView();
        });
        firestoreUnsubscribes.push(unsubRecipes);

        // 2. Inventory sync
        const unsubInv = db.collection("inventory").onSnapshot(snapshot => {
            localInventory = [];
            snapshot.forEach(doc => {
                localInventory.push(doc.data());
            });
            refreshCurrentView();
        }, error => {
            console.warn("Sincronización de inventario en espera de permisos:", error.message);
            loadLocalData();
            refreshCurrentView();
        });
        firestoreUnsubscribes.push(unsubInv);

        // 3. Clients sync
        const unsubClients = db.collection("clients").onSnapshot(snapshot => {
            localClients = [];
            snapshot.forEach(doc => {
                localClients.push(doc.data());
            });
            refreshCurrentView();
        }, error => {
            console.warn("Sincronización de clientes en espera de permisos:", error.message);
            loadLocalData();
            refreshCurrentView();
        });
        firestoreUnsubscribes.push(unsubClients);

        // 4. Orders sync
        const unsubOrders = db.collection("orders").onSnapshot(snapshot => {
            localOrders = [];
            snapshot.forEach(doc => {
                localOrders.push(doc.data());
            });
            refreshCurrentView();
        }, error => {
            console.warn("Sincronización de pedidos en espera de permisos:", error.message);
            loadLocalData();
            refreshCurrentView();
        });
        firestoreUnsubscribes.push(unsubOrders);

        // 5. Quotes sync
        const unsubQuotes = db.collection("quotes").onSnapshot(snapshot => {
            localQuotes = [];
            snapshot.forEach(doc => {
                localQuotes.push(doc.data());
            });
            localStorage.setItem(QUOTES_KEY, JSON.stringify(localQuotes));
            updateSavedQuotesBadge();
            if (!document.getElementById('quotes-modal-overlay')?.classList.contains('hidden')) {
                renderSavedQuotesList();
            }
        }, error => {
            console.warn("Sincronización de presupuestos en espera de permisos:", error.message);
            localQuotes = getLocalQuotes();
            updateSavedQuotesBadge();
        });
        firestoreUnsubscribes.push(unsubQuotes);

        // 6. Ingredient Lists sync
        const unsubIngLists = db.collection("ingredientLists").onSnapshot(snapshot => {
            localIngredientLists = [];
            snapshot.forEach(doc => {
                localIngredientLists.push(doc.data());
            });
            localStorage.setItem(INGREDIENT_LISTS_KEY, JSON.stringify(localIngredientLists));
            refreshCurrentView();
        }, error => {
            console.warn("Sincronización de listas de ingredientes en espera de permisos:", error.message);
            localIngredientLists = getLocalIngredientLists();
            refreshCurrentView();
        });
        firestoreUnsubscribes.push(unsubIngLists);
    } catch (err) {
        console.warn("Error configurando escuchas Firestore:", err);
    }
}

function setupWhitelistSync() {
    if (!useFirebase || !db || !currentUser) {
        renderWhitelistUsersList();
        return;
    }

    try {
        whitelistUnsubscribe = db.collection("config").doc("whitelist").onSnapshot(doc => {
            if (doc.exists) {
                const data = doc.data();
                if (data && Array.isArray(data.emails)) {
                    authorizedUsers = data.emails.map(e => e.toLowerCase());
                    localStorage.setItem(WHITELIST_KEY, JSON.stringify(authorizedUsers));
                    checkCurrentUserAuth();
                }
            } else {
                db.collection("config").doc("whitelist").set({
                    emails: ["luisanadonquis2002@gmail.com"]
                }).then(() => {
                    authorizedUsers = ["luisanadonquis2002@gmail.com"];
                    localStorage.setItem(WHITELIST_KEY, JSON.stringify(authorizedUsers));
                    checkCurrentUserAuth();
                }).catch(err => {
                    console.warn("Error creando documento whitelist:", err);
                });
            }
            renderWhitelistUsersList();
        }, error => {
            console.warn("Sincronización de whitelist en espera:", error.message);
            renderWhitelistUsersList();
        });
    } catch (e) {
        renderWhitelistUsersList();
    }
}

function checkCurrentUserAuth() {
    if (DISABLE_LOGIN_FOR_TESTING) return;
    if (useFirebase && firebase.auth().currentUser) {
        const user = firebase.auth().currentUser;
        const userEmail = (user.email || '').toLowerCase();
        if (!authorizedUsers.includes(userEmail)) {
            document.getElementById('unauthorized-overlay').classList.remove('hidden');
            document.getElementById('login-overlay').classList.add('hidden');
            document.getElementById('lock-overlay')?.classList.add('hidden');
            
            currentUser = null;
            document.getElementById('sidebar-user-info').style.display = 'none';
            stopFirestoreSync();
            
            firebase.auth().signOut().catch(err => console.error("Error signing out unauthorized user:", err));
        }
    }
}

function renderWhitelistUsersList() {
    const listEl = document.getElementById('whitelist-users-list');
    if (!listEl) return;

    listEl.innerHTML = '';
    authorizedUsers.forEach(email => {
        const li = document.createElement('li');
        li.className = 'whitelist-item';
        
        const isDefaultOwner = email.toLowerCase() === 'luisanadonquis2002@gmail.com';
        
        li.innerHTML = `
            <span class="whitelist-email">${email}</span>
            ${isDefaultOwner ? 
                `<span style="font-size: 11px; color: var(--primary); font-weight: 700;">PROPIETARIO</span>` : 
                `<button class="btn-whitelist-del" onclick="removeEmailFromWhitelist('${email}')" title="Eliminar"><i class="ri-delete-bin-line"></i></button>`
            }
        `;
        listEl.appendChild(li);
    });
}

function addEmailToWhitelist() {
    const input = document.getElementById('input-whitelist-email');
    if (!input) return;
    const email = input.value.trim().toLowerCase();
    
    if (!email) {
        showToast('⚠️ Ingresa un correo válido', 'warning');
        return;
    }

    if (!email.includes('@') || !email.includes('.')) {
        showToast('⚠️ Formato de correo inválido', 'warning');
        return;
    }
    
    if (authorizedUsers.includes(email)) {
        showToast('⚠️ Este correo ya está en la lista', 'warning');
        return;
    }

    if (useFirebase) {
        const newEmails = [...authorizedUsers, email];
        db.collection("config").doc("whitelist").set({
            emails: newEmails
        }).then(() => {
            showToast('✅ Correo agregado correctamente', 'success');
            input.value = '';
        }).catch(err => {
            console.error("Error al agregar correo a la whitelist en Firebase:", err);
            showToast('❌ Error de permisos en Firebase', 'error');
        });
    } else {
        authorizedUsers.push(email);
        localStorage.setItem(WHITELIST_KEY, JSON.stringify(authorizedUsers));
        renderWhitelistUsersList();
        showToast('✅ Correo agregado localmente', 'success');
        input.value = '';
    }
}

function removeEmailFromWhitelist(email) {
    email = email.toLowerCase();
    if (email === 'luisanadonquis2002@gmail.com') {
        showToast('⚠️ No se puede eliminar al propietario por defecto', 'warning');
        return;
    }
    
    if (!confirm(`¿Eliminar ${email} del control de acceso?`)) return;

    if (useFirebase) {
        const newEmails = authorizedUsers.filter(e => e !== email);
        db.collection("config").doc("whitelist").set({
            emails: newEmails
        }).then(() => {
            showToast('🗑️ Correo eliminado correctamente', 'success');
        }).catch(err => {
            console.error("Error al eliminar correo de la whitelist en Firebase:", err);
            showToast('❌ Error de permisos en Firebase', 'error');
        });
    } else {
        authorizedUsers = authorizedUsers.filter(e => e !== email);
        localStorage.setItem(WHITELIST_KEY, JSON.stringify(authorizedUsers));
        renderWhitelistUsersList();
        showToast('🗑️ Correo eliminado localmente', 'success');
    }
}

window.removeEmailFromWhitelist = removeEmailFromWhitelist;

/* ═══════════════════════════════════════════════════════════
   FIREBASE AUTHENTICATION
   ═══════════════════════════════════════════════════════════ */
function initAuth() {
    if (DISABLE_LOGIN_FOR_TESTING) {
        document.getElementById('login-overlay')?.classList.add('hidden');
        document.getElementById('unauthorized-overlay')?.classList.add('hidden');
        
        currentUser = {
            uid: 'test_chef_sweet',
            displayName: 'Chef Pastelero',
            email: 'chef@canelosweet.com',
            photoURL: 'icon-192.png'
        };

        const sidebarPhoto = document.getElementById('sidebar-user-photo');
        const sidebarName = document.getElementById('sidebar-user-name');
        const sidebarEmail = document.getElementById('sidebar-user-email');
        const sidebarWidget = document.getElementById('sidebar-user-info');
        
        if (sidebarPhoto) sidebarPhoto.src = 'icon-192.png';
        if (sidebarName) sidebarName.textContent = 'Chef Canelo 🧁';
        if (sidebarEmail) sidebarEmail.textContent = 'Modo Test Activo';
        if (sidebarWidget) sidebarWidget.style.display = 'flex';
        
        updateConnectionBadge();
        updateSettingsUI();
        loadLocalData();
        return;
    }

    if (!useFirebase) {
        // Local mode doesn't require firebase auth, hide login
        document.getElementById('login-overlay').classList.add('hidden');
        document.getElementById('sidebar-user-info').style.display = 'none';
        return;
    }

    firebase.auth().onAuthStateChanged(user => {
        if (user) {
            const userEmail = (user.email || '').toLowerCase();
            if (!authorizedUsers.includes(userEmail)) {
                // Not authorized! Show unauthorized overlay, hide login/lock, and sign out
                document.getElementById('unauthorized-overlay').classList.remove('hidden');
                document.getElementById('login-overlay').classList.add('hidden');
                document.getElementById('lock-overlay')?.classList.add('hidden');
                
                currentUser = null;
                document.getElementById('sidebar-user-info').style.display = 'none';
                
                firebase.auth().signOut().catch(err => console.error("Error signing out unauthorized user:", err));
                return;
            }

            currentUser = user;
            setupFirestoreSync();
            setupWhitelistSync();
            document.getElementById('login-overlay').classList.add('hidden');
            
            // Show sidebar profile info
            const sidebarPhoto = document.getElementById('sidebar-user-photo');
            const sidebarName = document.getElementById('sidebar-user-name');
            const sidebarEmail = document.getElementById('sidebar-user-email');
            const sidebarWidget = document.getElementById('sidebar-user-info');
            
            if (sidebarPhoto) sidebarPhoto.src = user.photoURL || 'https://via.placeholder.com/38';
            if (sidebarName) sidebarName.textContent = user.displayName || 'Usuario';
            if (sidebarEmail) sidebarEmail.textContent = user.email || '';
            if (sidebarWidget) sidebarWidget.style.display = 'flex';
            
            // Update adjusting inputs
            updateSettingsUI();
            
            // Check biometric lock on load
            if (biometricsLockEnabled && !appLocked && !sessionStorage.getItem('sweetcalc_session_unlocked')) {
                lockApp();
            }
            
            // Initialize notifications check
            checkUpcomingDeliveriesForNotification();
        } else {
            currentUser = null;
            stopFirestoreSync();
            updateConnectionBadge();
            // Only show login-overlay if unauthorized-overlay is hidden
            if (document.getElementById('unauthorized-overlay').classList.contains('hidden')) {
                document.getElementById('login-overlay').classList.remove('hidden');
            }
            document.getElementById('sidebar-user-info').style.display = 'none';
        }
    });

    // Local mode button
    document.getElementById('btn-login-local')?.addEventListener('click', () => {
        useFirebase = false;
        currentUser = null;
        stopFirestoreSync();
        document.getElementById('login-overlay').classList.add('hidden');
        updateConnectionBadge();
        loadLocalData();
        refreshCurrentView();
        showToast('✨ Modo local activado. Tus datos se guardan en este dispositivo.', 'info');
    });

    // Sign in button
    document.getElementById('btn-login-google')?.addEventListener('click', loginWithGoogle);
    
    // Sign out button
    document.getElementById('btn-logout')?.addEventListener('click', logout);

    // Tab buttons
    const tabSignin = document.getElementById('tab-login-signin');
    const tabSignup = document.getElementById('tab-login-signup');
    const formLogin = document.getElementById('form-login');
    const formSignup = document.getElementById('form-signup');

    if (tabSignin && tabSignup && formLogin && formSignup) {
        tabSignin.addEventListener('click', () => {
            tabSignin.classList.add('active');
            tabSignup.classList.remove('active');
            formLogin.classList.remove('hidden');
            formSignup.classList.add('hidden');
        });

        tabSignup.addEventListener('click', () => {
            tabSignup.classList.add('active');
            tabSignin.classList.remove('active');
            formSignup.classList.remove('hidden');
            formLogin.classList.add('hidden');
        });
    }

    // Login Form Submit
    document.getElementById('form-login')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;

        // Optimistic whitelist check before hitting Firebase
        if (!authorizedUsers.includes(email.toLowerCase())) {
            document.getElementById('unauthorized-overlay').classList.remove('hidden');
            document.getElementById('login-overlay').classList.add('hidden');
            return;
        }

        firebase.auth().signInWithEmailAndPassword(email, password)
            .then(() => {
                showToast('👋 Sesión iniciada correctamente', 'success');
            })
            .catch((error) => {
                console.error("Error al iniciar sesión:", error);
                let msg = '❌ Error al iniciar sesión';
                if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
                    msg = '❌ Correo o contraseña incorrectos';
                } else if (error.code === 'auth/invalid-email') {
                    msg = '❌ Correo electrónico inválido';
                } else if (error.code === 'auth/user-disabled') {
                    msg = '❌ Esta cuenta ha sido deshabilitada';
                }
                showToast(msg, 'error');
            });
    });

    // Signup Form Submit
    document.getElementById('form-signup')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('signup-name').value.trim();
        const email = document.getElementById('signup-email').value.trim();
        const password = document.getElementById('signup-password').value;

        // Security check: Only whitelist emails can sign up
        if (!authorizedUsers.includes(email.toLowerCase())) {
            document.getElementById('unauthorized-overlay').classList.remove('hidden');
            document.getElementById('login-overlay').classList.add('hidden');
            return;
        }

        firebase.auth().createUserWithEmailAndPassword(email, password)
            .then((userCredential) => {
                const user = userCredential.user;
                return user.updateProfile({
                    displayName: name
                }).then(() => {
                    showToast('🎉 Cuenta creada correctamente', 'success');
                    // Switch back to login tab
                    document.getElementById('tab-login-signin')?.click();
                });
            })
            .catch((error) => {
                console.error("Error al registrarse:", error);
                let msg = '❌ Error al crear cuenta';
                if (error.code === 'auth/email-already-in-use') {
                    msg = '❌ El correo ya está registrado';
                } else if (error.code === 'auth/weak-password') {
                    msg = '❌ La contraseña debe tener al menos 6 caracteres';
                } else if (error.code === 'auth/invalid-email') {
                    msg = '❌ Correo electrónico inválido';
                }
                showToast(msg, 'error');
            });
    });

    // Unauthorized back to login button
    document.getElementById('btn-unauthorized-logout')?.addEventListener('click', () => {
        document.getElementById('unauthorized-overlay').classList.add('hidden');
        document.getElementById('login-overlay').classList.remove('hidden');
        firebase.auth().signOut().catch(err => console.error("Error signing out:", err));
    });
}

function loginWithGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider)
        .then(() => {
            showToast('👋 Sesión iniciada correctamente', 'success');
        })
        .catch(error => {
            console.error("Error al iniciar sesión con Google:", error);
            showToast('❌ Error al iniciar sesión con Google', 'error');
        });
}

function logout() {
    if (!confirm('¿Cerrar sesión en este dispositivo?')) return;
    
    // Clear biometric lock session key
    sessionStorage.removeItem('sweetcalc_session_unlocked');
    
    if (useFirebase) {
        firebase.auth().signOut()
            .then(() => {
                showToast('👋 Sesión cerrada', 'success');
                navigateTo('dashboard');
            })
            .catch(error => {
                console.error("Error al cerrar sesión:", error);
            });
    } else {
        showToast('👋 Sesión cerrada (Modo Local)', 'success');
    }
}

/* ═══════════════════════════════════════════════════════════
   BIOMETRIC LOCK (WEBUNHN: FACE ID / TOUCH ID / HUELLA)
   ═══════════════════════════════════════════════════════════ */
async function registerBiometrics() {
    if (!window.PublicKeyCredential) {
        showToast('⚠️ Tu navegador o dispositivo no soporta Face ID / Huella', 'warning');
        return false;
    }

    try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);

        const rpId = window.location.hostname;
        const userId = currentUser ? currentUser.uid : "local_user";
        
        const createOptions = {
            publicKey: {
                challenge: challenge,
                rp: { name: "Canelo Sweet", id: rpId },
                user: {
                    id: Uint8Array.from(userId, c => c.charCodeAt(0)),
                    name: currentUser ? currentUser.email : "local@sweet.com",
                    displayName: currentUser ? currentUser.displayName : "Usuario Local"
                },
                pubKeyCredParams: [{ type: "public-key", alg: -7 }], // ES256
                authenticatorSelection: {
                    authenticatorAttachment: "platform", // Face ID, Touch ID, Huella
                    userVerification: "required"
                },
                timeout: 60000
            }
        };

        const credential = await navigator.credentials.create(createOptions);
        if (credential) {
            const credId = btoa(String.fromCharCode.apply(null, new Uint8Array(credential.rawId)));
            localStorage.setItem('sweetcalc_biometric_cred_id', credId);
            biometricCredentialId = credId;
            showToast('🔒 Face ID / Huella configurada exitosamente', 'success');
            return true;
        }
    } catch (error) {
        console.error("Error al registrar biometría:", error);
        showToast('❌ Registro biométrico fallido o cancelado', 'error');
        return false;
    }
    return false;
}

async function verifyBiometrics() {
    if (!biometricCredentialId) {
        showToast('⚠️ No hay biometría registrada en este dispositivo', 'warning');
        return false;
    }

    try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);

        const credIdBuffer = Uint8Array.from(atob(biometricCredentialId), c => c.charCodeAt(0));
        const rpId = window.location.hostname;

        const getOptions = {
            publicKey: {
                challenge: challenge,
                rpId: rpId,
                allowCredentials: [{
                    id: credIdBuffer,
                    type: 'public-key'
                }],
                userVerification: "required",
                timeout: 60000
            }
        };

        const assertion = await navigator.credentials.get(getOptions);
        if (assertion) {
            unlockApp();
            showToast('🔓 Acceso verificado correctamente', 'success');
            return true;
        }
    } catch (error) {
        console.error("Error al verificar biometría:", error);
        showToast('❌ Verificación fallida o cancelada', 'error');
        return false;
    }
    return false;
}

function lockApp() {
    appLocked = true;
    const lockOverlay = document.getElementById('lock-overlay');
    if (lockOverlay) {
        lockOverlay.classList.remove('hidden');
    }
}

function unlockApp() {
    appLocked = false;
    sessionStorage.setItem('sweetcalc_session_unlocked', 'true');
    const lockOverlay = document.getElementById('lock-overlay');
    if (lockOverlay) {
        lockOverlay.classList.add('hidden');
    }
}

function checkBiometricCompatibility() {
    const compatBadge = document.getElementById('biometric-compatibility');
    if (!compatBadge) return;

    if (window.PublicKeyCredential) {
        compatBadge.className = 'badge-status badge-green';
        compatBadge.innerHTML = '<i class="ri-checkbox-circle-line"></i> Compatible (Face ID / Huella)';
    } else {
        compatBadge.className = 'badge-status badge-red';
        compatBadge.innerHTML = '<i class="ri-close-circle-line"></i> No Compatible';
        const toggle = document.getElementById('toggle-biometrics-lock');
        if (toggle) {
            toggle.disabled = true;
            toggle.checked = false;
        }
    }
}

/* ═══════════════════════════════════════════════════════════
   SETTINGS & NOTIFICATIONS ENGINE
   ═══════════════════════════════════════════════════════════ */
function initSettings() {
    checkBiometricCompatibility();

    const toggleBiometrics = document.getElementById('toggle-biometrics-lock');
    if (toggleBiometrics) {
        toggleBiometrics.checked = biometricsLockEnabled;
        toggleBiometrics.addEventListener('change', async (e) => {
            if (e.target.checked) {
                const success = await registerBiometrics();
                if (success) {
                    biometricsLockEnabled = true;
                    localStorage.setItem('sweetcalc_biometrics_lock', 'true');
                } else {
                    e.target.checked = false;
                    biometricsLockEnabled = false;
                    localStorage.setItem('sweetcalc_biometrics_lock', 'false');
                }
            } else {
                biometricsLockEnabled = false;
                localStorage.setItem('sweetcalc_biometrics_lock', 'false');
                localStorage.removeItem('sweetcalc_biometric_cred_id');
                biometricCredentialId = null;
                showToast('🔓 Bloqueo biométrico desactivado', 'warning');
            }
            updateSettingsUI();
        });
    }

    document.getElementById('btn-test-biometrics')?.addEventListener('click', async () => {
        if (!biometricCredentialId) {
            showToast('👉 Primero debes activar el Bloqueo por Huella / Rostro', 'warning');
            return;
        }
        lockApp();
        setTimeout(() => {
            verifyBiometrics();
        }, 300);
    });

    document.getElementById('btn-unlock-biometric')?.addEventListener('click', () => {
        verifyBiometrics();
    });
    
    document.getElementById('btn-unlock-fallback')?.addEventListener('click', () => {
        if (confirm('¿Quieres volver a iniciar sesión para desbloquear?')) {
            unlockApp();
            logout();
        }
    });

    document.getElementById('btn-request-notification-permission')?.addEventListener('click', () => {
        requestNotificationPermission();
    });

    document.getElementById('btn-test-notification')?.addEventListener('click', () => {
        sendTestNotification();
    });

    const toggleNotifications = document.getElementById('toggle-notifications-enabled');
    if (toggleNotifications) {
        toggleNotifications.checked = notificationsEnabled;
        toggleNotifications.addEventListener('change', (e) => {
            notificationsEnabled = e.target.checked;
            localStorage.setItem('sweetcalc_notifications_enabled', notificationsEnabled ? 'true' : 'false');
            if (notificationsEnabled && Notification.permission !== 'granted') {
                requestNotificationPermission();
            }
            updateSettingsUI();
        });
    }

    const selectAdvance = document.getElementById('select-notification-advance');
    if (selectAdvance) {
        selectAdvance.value = notificationAdvance;
        selectAdvance.addEventListener('change', (e) => {
            notificationAdvance = e.target.value;
            localStorage.setItem('sweetcalc_notification_advance', notificationAdvance);
            showToast('✅ Configuración de alertas guardada', 'success');
        });
    }

    // Access control listeners
    document.getElementById('btn-add-whitelist-email')?.addEventListener('click', addEmailToWhitelist);
    document.getElementById('input-whitelist-email')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addEmailToWhitelist();
        }
    });

    document.getElementById('btn-unauthorized-logout')?.addEventListener('click', () => {
        document.getElementById('unauthorized-overlay').classList.add('hidden');
        document.getElementById('login-overlay').classList.remove('hidden');
        if (useFirebase) {
            firebase.auth().signOut().catch(err => console.error("Error signing out:", err));
        }
    });

    updateSettingsUI();
}

function updateSettingsUI() {
    if (currentUser) {
        const photoEl = document.getElementById('settings-user-photo');
        const nameEl = document.getElementById('settings-user-name');
        const emailEl = document.getElementById('settings-user-email');

        if (photoEl) photoEl.src = currentUser.photoURL || 'https://via.placeholder.com/80';
        if (nameEl) nameEl.textContent = currentUser.displayName || 'Usuario';
        if (emailEl) emailEl.textContent = currentUser.email || '';
    } else {
        const nameEl = document.getElementById('settings-user-name');
        const emailEl = document.getElementById('settings-user-email');
        if (nameEl) nameEl.textContent = 'Modo Local';
        if (emailEl) emailEl.textContent = 'Sin sesión en la nube';
    }

    const permBadge = document.getElementById('notification-permission-badge');
    if (permBadge) {
        if (!('Notification' in window)) {
            permBadge.className = 'badge-status badge-red';
            permBadge.innerHTML = '<i class="ri-close-circle-line"></i> No Soportado';
            return;
        }
        const status = Notification.permission;
        if (status === 'granted') {
            permBadge.className = 'badge-status badge-green';
            permBadge.innerHTML = '<i class="ri-checkbox-circle-line"></i> Permitido';
        } else if (status === 'denied') {
            permBadge.className = 'badge-status badge-red';
            permBadge.innerHTML = '<i class="ri-close-circle-line"></i> Bloqueado';
        } else {
            permBadge.className = 'badge-status badge-gray';
            permBadge.innerHTML = '<i class="ri-question-line"></i> No Solicitado';
        }
    }
}

function requestNotificationPermission() {
    if (!('Notification' in window)) {
        showToast('⚠️ Tu navegador no soporta notificaciones de escritorio', 'warning');
        return;
    }

    Notification.requestPermission().then(permission => {
        updateSettingsUI();
        if (permission === 'granted') {
            showToast('🔔 Permiso de notificaciones otorgado', 'success');
        } else {
            showToast('❌ Permiso de notificaciones denegado', 'error');
        }
    });
}

function sendTestNotification() {
    if (Notification.permission !== 'granted') {
        showToast('👉 Primero debes solicitar y autorizar los permisos de notificación', 'warning');
        return;
    }

    new Notification("Canelo Sweet", {
        body: "¡Hola! Las notificaciones de recordatorios están funcionando perfectamente.",
        icon: "https://cdn.jsdelivr.net/npm/remixicon@3.5.0/icons/Logos/cake-3-fill.svg"
    });
}

function checkUpcomingDeliveriesForNotification() {
    if (!notificationsEnabled || Notification.permission !== 'granted') return;

    const orders = getOrders();
    const todayStr = getTodayISO();
    const pendingOrders = orders.filter(o => o.status !== 'delivered');
    if (pendingOrders.length === 0) return;

    const todayDate = new Date();
    todayDate.setHours(0,0,0,0);
    
    pendingOrders.forEach(o => {
        if (!o.deliveryDate) return;
        
        const delivery = new Date(o.deliveryDate + 'T00:00:00');
        delivery.setHours(0,0,0,0);
        
        const diffTime = delivery - todayDate;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let shouldNotify = false;
        let timeLabel = "";

        if (notificationAdvance === 'today' && o.deliveryDate === todayStr) {
            shouldNotify = true;
            timeLabel = "para HOY";
        } else if (notificationAdvance === '1day' && diffDays === 1) {
            shouldNotify = true;
            timeLabel = "para MAÑANA";
        } else if (notificationAdvance === '2days' && diffDays === 2) {
            shouldNotify = true;
            timeLabel = "en 2 días";
        }

        if (shouldNotify) {
            const notifiedKey = `sweetcalc_notified_${o.id}_${o.status}`;
            if (!localStorage.getItem(notifiedKey)) {
                new Notification(`Entrega Pendiente ${timeLabel}`, {
                    body: `${o.clientName || 'Cliente'}: ${o.description} ($${parseFloat(o.price || 0).toFixed(2)})`,
                    requireInteraction: true
                });
                localStorage.setItem(notifiedKey, 'true');
            }
        }
    });
}

/* ═══════════════════════════════════════════════════════════
   ACTIVITY INACTIVITY LOCKER
   ═══════════════════════════════════════════════════════════ */
function initActivityTracker() {
    const events = ['mousedown', 'keydown', 'touchstart'];
    let lastThrottledTime = Date.now();

    events.forEach(name => {
        document.addEventListener(name, () => {
            const now = Date.now();
            if (now - lastThrottledTime > 3000) {
                lastActivityTime = now;
                lastThrottledTime = now;
            }
        }, { passive: true });
    });

    setInterval(() => {
        if (currentUser && biometricsLockEnabled && !appLocked) {
            const inactiveMinutes = (Date.now() - lastActivityTime) / 60000;
            if (inactiveMinutes >= 10) {
                lockApp();
                showToast('🔒 Aplicación bloqueada por inactividad', 'warning');
            }
        }
    }, 60000);
}

function refreshCurrentView() {
    const activeSidebar = document.querySelector('.sidebar-item.active');
    const activeView = activeSidebar ? activeSidebar.dataset.view : 'dashboard';
    
    refreshModule(activeView);
    
    if (activeView !== 'dashboard') {
        refreshDashboardCountersOnly();
    }
}

function refreshDashboardCountersOnly() {
    const dashRecipes = document.getElementById('dash-recipes-count');
    const dashClients = document.getElementById('dash-clients-count');
    const dashPending = document.getElementById('dash-pending-orders');
    const dashRevenue = document.getElementById('dash-revenue');
    
    if (dashRecipes) dashRecipes.textContent = localRecipes.length;
    if (dashClients) dashClients.textContent = localClients.length;
    if (dashPending) dashPending.textContent = localOrders.filter(o => o.status !== 'delivered').length;
    
    if (dashRevenue) {
        const now = new Date();
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();
        const monthRevenue = localOrders
            .filter(o => o.status === 'delivered')
            .filter(o => {
                const d = new Date(o.deliveryDate || o.createdAt);
                return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
            })
            .reduce((sum, o) => sum + (parseFloat(o.price) || 0), 0);
        dashRevenue.textContent = formatCurrency(monthRevenue);
    }
}

/* ═══════════════════════════════════════════════════════════
   CALENDAR STATE VARIABLES
   ═══════════════════════════════════════════════════════════ */
let calCurrentMonth = new Date().getMonth();
let calCurrentYear = new Date().getFullYear();
let orderViewMode = 'list';

/* ═══════════════════════════════════════════════════════════
   NAVIGATION SYSTEM
   ═══════════════════════════════════════════════════════════ */
function navigateTo(viewId) {
    // Hide all views
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    // Show target view
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.add('active');

    // Update sidebar active
    document.querySelectorAll('.sidebar-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewId);
    });

    // Update mobile tabs active
    document.querySelectorAll('.mob-tab[data-view]').forEach(tab => {
        if (tab.dataset.view !== 'more') {
            tab.classList.toggle('active', tab.dataset.view === viewId);
        }
    });

    // Close more menu
    const mobMoreMenu = document.getElementById('mob-more-menu');
    if (mobMoreMenu) mobMoreMenu.classList.add('hidden');

    // Refresh module data
    refreshModule(viewId);

    // Save last view
    localStorage.setItem('sweetcalc_last_view', viewId);
}

function initNavigation() {
    const sidebarItems = document.querySelectorAll('.sidebar-item');
    const mobTabs = document.querySelectorAll('.mob-tab[data-view]');
    const mobMoreItems = document.querySelectorAll('.mob-more-item[data-view]');
    const mobMoreBtn = document.getElementById('mob-more-btn');
    const mobMoreMenu = document.getElementById('mob-more-menu');

    sidebarItems.forEach(item => {
        item.addEventListener('click', () => navigateTo(item.dataset.view));
    });

    mobTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            if (tab.dataset.view === 'more') {
                mobMoreMenu.classList.toggle('hidden');
            } else {
                navigateTo(tab.dataset.view);
            }
        });
    });

    mobMoreItems.forEach(item => {
        item.addEventListener('click', () => navigateTo(item.dataset.view));
    });

    // Click outside more menu to close
    document.addEventListener('click', (e) => {
        if (mobMoreMenu && !mobMoreMenu.contains(e.target) && e.target !== mobMoreBtn && !mobMoreBtn.contains(e.target)) {
            mobMoreMenu.classList.add('hidden');
        }
    });

    // Sidebar collapse
    const collapseBtn = document.getElementById('btn-sidebar-collapse');
    const sidebar = document.getElementById('sidebar');
    const collapseIcon = document.getElementById('collapse-icon');
    if (collapseBtn && sidebar) {
        const isCollapsed = localStorage.getItem('sweetcalc_sidebar_collapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
            if (collapseIcon) collapseIcon.className = 'ri-menu-unfold-line';
        }
        collapseBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            const nowCollapsed = sidebar.classList.contains('collapsed');
            localStorage.setItem('sweetcalc_sidebar_collapsed', nowCollapsed);
            if (collapseIcon) {
                collapseIcon.className = nowCollapsed ? 'ri-menu-unfold-line' : 'ri-menu-fold-line';
            }
        });
    }

    // Restore last view
    const lastView = localStorage.getItem('sweetcalc_last_view') || 'dashboard';
    navigateTo(lastView);
}

function refreshModule(viewId) {
    refreshClientsDatalist();
    updateSavedQuotesBadge();
    switch (viewId) {
        case 'dashboard': refreshDashboard(); break;
        case 'calculator': updateSavedQuotesBadge(); break;
        case 'inventory': refreshInventory(); break;
        case 'recipes': refreshRecipesCatalog(); break;
        case 'ingredient-lists': refreshIngredientLists(); break;
        case 'clients': refreshClients(); break;
        case 'orders': refreshOrders(); break;
        case 'finances': refreshFinances(); break;
        case 'settings': updateSettingsUI(); break;
    }
}

/* ═══════════════════════════════════════════════════════════
   THEME TOGGLE (DESKTOP + MOBILE + SETTINGS + STATUS BAR)
   ═══════════════════════════════════════════════════════════ */
function applyTheme(theme, persist = true) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    if (persist) localStorage.setItem('sweetcalc_theme', resolved);
    updateThemeIcon(resolved);

    // Sync mobile browser status bar color
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'dark' ? '#090B14' : '#F7F8FC');
    }

    // Re-render dashboard chart so center label updates contrast immediately
    if (document.getElementById('view-dashboard')?.classList.contains('active')) {
        try { drawDonutChart(getSavedRecipes()); } catch (_) {}
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(currentTheme === 'light' ? 'dark' : 'light', true);
}

function initTheme() {
    document.getElementById('btn-theme-toggle')?.addEventListener('click', toggleTheme);
    document.getElementById('btn-mobile-top-theme')?.addEventListener('click', toggleTheme);
    document.getElementById('btn-mobile-theme-toggle')?.addEventListener('click', () => {
        toggleTheme();
        document.getElementById('mob-more-menu')?.classList.add('hidden');
    });
    document.getElementById('toggle-settings-dark-mode')?.addEventListener('change', (e) => {
        applyTheme(e.target.checked ? 'dark' : 'light', true);
    });

    const savedTheme = localStorage.getItem('sweetcalc_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'), false);
}

function updateThemeIcon(theme) {
    const isDark = theme === 'dark';
    const iconClass = isDark ? 'ri-sun-line' : 'ri-moon-line';

    const icon = document.getElementById('theme-icon');
    if (icon) icon.className = iconClass;

    const mobTopIcon = document.getElementById('mobile-top-theme-icon');
    if (mobTopIcon) mobTopIcon.className = iconClass;

    const mobMenuIcon = document.getElementById('mobile-theme-icon');
    if (mobMenuIcon) mobMenuIcon.className = iconClass;

    const mobMenuLabel = document.getElementById('mobile-theme-label');
    if (mobMenuLabel) mobMenuLabel.textContent = isDark ? 'Modo Claro' : 'Modo Oscuro';

    const settingsToggle = document.getElementById('toggle-settings-dark-mode');
    if (settingsToggle) settingsToggle.checked = isDark;
}

/* ═══════════════════════════════════════════════════════════
   TOAST NOTIFICATIONS
   ═══════════════════════════════════════════════════════════ */
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast hidden';
    if (type === 'success') toast.classList.add('toast-success');
    else if (type === 'warning') toast.classList.add('toast-warning');
    else if (type === 'error') toast.classList.add('toast-error');
    toast.classList.remove('hidden');
    void toast.offsetWidth;
    toast.classList.add('show');
    if (window.toastTimer) clearTimeout(window.toastTimer);
    if (window.toastHideTimer) clearTimeout(window.toastHideTimer);
    // Error toasts stay longer so the user can read the diagnostic info
    const duration = type === 'error' ? 6000 : 3000;
    window.toastTimer = setTimeout(() => {
        toast.classList.remove('show');
        window.toastHideTimer = setTimeout(() => toast.classList.add('hidden'), 400);
    }, duration);
}

/* ═══════════════════════════════════════════════════════════
   UTILITY FUNCTIONS
   ═══════════════════════════════════════════════════════════ */
function updateTextWithPulse(elId, newText) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (el.textContent === newText) return;
    el.textContent = newText;
    el.classList.remove('pulse-update');
    void el.offsetWidth;
    el.classList.add('pulse-update');
}

let saveDraftTimeout;
function saveDraftDebounced() {
    clearTimeout(saveDraftTimeout);
    saveDraftTimeout = setTimeout(() => saveDraft(), 400);
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// Helper: extract readable Firebase error message
function getFirebaseErrorMsg(err) {
    if (!err) return 'Error desconocido';
    if (err.code === 'permission-denied' || (err.message && err.message.includes('permission'))) {
        return 'Permisos insuficientes en Firebase. Revisa las reglas de seguridad de Firestore.';
    }
    if (err.code === 'unavailable' || err.code === 'failed-precondition') {
        return 'Firebase no disponible. Verifica tu conexión a internet.';
    }
    if (err.code === 'unauthenticated' || err.code === 'auth/network-request-failed') {
        return 'Sesión expirada o sin autenticación. Inicia sesión nuevamente.';
    }
    return err.message || err.code || 'Error desconocido en Firebase';
}

// Helper: check if user has active Firebase session
function ensureFirebaseAuth() {
    if (DISABLE_LOGIN_FOR_TESTING) return true;
    if (!useFirebase) return true;
    if (!firebase.auth().currentUser) {
        showToast('⚠️ Debes iniciar sesión para guardar en la nube', 'warning');
        document.getElementById('login-overlay').classList.remove('hidden');
        return false;
    }
    return true;
}

// Helper: fallback save to localStorage when cloud fails
function fallbackLocalSave(storageKey, localArray, item, itemLabel) {
    const localList = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const idx = localList.findIndex(i => i.id === item.id);
    if (idx >= 0) {
        localList[idx] = item;
    } else {
        localList.push(item);
    }
    localStorage.setItem(storageKey, JSON.stringify(localList));
    // Also update the in-memory array
    const memIdx = localArray.findIndex(i => i.id === item.id);
    if (memIdx >= 0) {
        localArray[memIdx] = item;
    } else {
        localArray.push(item);
    }
    showToast(`⚠️ ${itemLabel} guardado localmente como respaldo`, 'warning');
}

function formatCurrency(amount) {
    return `$${(parseFloat(amount) || 0).toFixed(2)}`;
}

function getToday() {
    return new Date().toLocaleDateString('es-VE');
}

function getTodayISO() {
    return new Date().toISOString().split('T')[0];
}

/* ═══════════════════════════════════════════════════════════
   MODULE 1: DASHBOARD
   ═══════════════════════════════════════════════════════════ */
function refreshDashboard() {
    // Date
    const dateEl = document.getElementById('dashboard-date');
    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }

    // Counts
    const recipes = getSavedRecipes();
    const clients = getClients();
    const orders = getOrders();
    const pendingOrders = orders.filter(o => o.status !== 'delivered');
    const deliveredOrders = orders.filter(o => o.status === 'delivered');

    // Revenue this month
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();
    const monthRevenue = deliveredOrders
        .filter(o => {
            const d = new Date(o.deliveryDate || o.createdAt);
            return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
        })
        .reduce((sum, o) => sum + (parseFloat(o.price) || 0), 0);

    document.getElementById('dash-recipes-count').textContent = recipes.length;
    document.getElementById('dash-clients-count').textContent = clients.length;
    document.getElementById('dash-pending-orders').textContent = pendingOrders.length;
    document.getElementById('dash-revenue').textContent = formatCurrency(monthRevenue);

    // Donut chart
    drawDonutChart(recipes);

    // Recent orders
    renderRecentOrders(orders);

    // Low stock
    renderLowStock();

    // Popular recipes
    renderPopularRecipes(recipes);
}

function drawDonutChart(recipes) {
    const canvas = document.getElementById('dash-donut-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width; const h = canvas.height;
    const cx = w / 2; const cy = h / 2;
    const radius = Math.min(w, h) / 2 - 20;
    const innerRadius = radius * 0.6;

    ctx.clearRect(0, 0, w, h);

    if (recipes.length === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#E8EAF6';
        ctx.fill();
        ctx.font = '14px Inter'; ctx.fillStyle = '#8D99AE'; ctx.textAlign = 'center';
        ctx.fillText('Sin datos', cx, cy + 5);
        document.getElementById('dash-chart-legend').innerHTML = '';
        return;
    }

    // Calculate avg costs by section
    let ponqueTotal = 0, rellenoTotal = 0, decoracionTotal = 0, count = 0;
    recipes.forEach(r => {
        if (r.sections) {
            count++;
            (r.sections.ponque || []).forEach(i => {
                if (i.type === 'fixed') ponqueTotal += parseFloat(i.cost) || 0;
                else {
                    const pres = parseFloat(i.pres) || 0;
                    const cost = parseFloat(i.cost) || 0;
                    const qty = parseFloat(i.qty) || 0;
                    if (pres > 0) ponqueTotal += (cost / pres) * qty;
                }
            });
            (r.sections.relleno || []).forEach(i => {
                if (i.type === 'fixed') rellenoTotal += parseFloat(i.cost) || 0;
                else {
                    const pres = parseFloat(i.pres) || 0;
                    const cost = parseFloat(i.cost) || 0;
                    const qty = parseFloat(i.qty) || 0;
                    if (pres > 0) rellenoTotal += (cost / pres) * qty;
                }
            });
            (r.sections.decoracion || []).forEach(i => {
                if (i.type === 'fixed') decoracionTotal += parseFloat(i.cost) || 0;
                else {
                    const pres = parseFloat(i.pres) || 0;
                    const cost = parseFloat(i.cost) || 0;
                    const qty = parseFloat(i.qty) || 0;
                    if (pres > 0) decoracionTotal += (cost / pres) * qty;
                }
            });
        }
    });

    const data = [
        { label: 'Ponqué', value: ponqueTotal, color: '#696FC7' },
        { label: 'Relleno', value: rellenoTotal, color: '#A7AAE1' },
        { label: 'Decoración', value: decoracionTotal, color: '#D98897' },
    ];

    const total = data.reduce((s, d) => s + d.value, 0);
    if (total === 0) {
        data.forEach(d => d.value = 1);
    }
    const grandTotal = data.reduce((s, d) => s + d.value, 0);

    let startAngle = -Math.PI / 2;
    data.forEach(d => {
        const sliceAngle = (d.value / grandTotal) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
        ctx.arc(cx, cy, innerRadius, startAngle + sliceAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = d.color;
        ctx.fill();
        startAngle += sliceAngle;
    });

    // Center text
    ctx.font = 'bold 22px Outfit'; ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#2B2D42'; ctx.textAlign = 'center';
    ctx.fillText(formatCurrency(total === 0 ? 0 : ponqueTotal + rellenoTotal + decoracionTotal), cx, cy + 8);

    // Legend
    const legendEl = document.getElementById('dash-chart-legend');
    legendEl.innerHTML = data.map(d => `
        <div class="legend-item">
            <span class="legend-dot" style="background:${d.color}"></span>
            <span>${d.label}: ${formatCurrency(total === 0 ? 0 : d.value)}</span>
        </div>
    `).join('');
}

function renderRecentOrders(orders) {
    const container = document.getElementById('dash-recent-orders');
    const recent = orders.slice(-5).reverse();
    if (recent.length === 0) {
        container.innerHTML = '<div class="empty-state-mini"><i class="ri-inbox-line"></i> No hay pedidos aún</div>';
        return;
    }
    container.innerHTML = recent.map(o => `
        <div class="recent-order-item">
            <div class="recent-order-info">
                <strong>${escapeHtml(o.clientName || 'Sin cliente')}</strong>
                <span>${escapeHtml(o.description || 'Sin descripción')} · <span class="status-badge status-${escapeHtml(o.status)}">${escapeHtml(getStatusLabel(o.status))}</span></span>
            </div>
            <span class="recent-order-price">${formatCurrency(o.price)}</span>
        </div>
    `).join('');
}

function renderLowStock() {
    const container = document.getElementById('dash-low-stock');
    const inventory = getInventory();
    const low = inventory.filter(i => (parseFloat(i.stock) || 0) <= (parseFloat(i.minStock) || 0) && parseFloat(i.minStock) > 0);
    if (low.length === 0) {
        container.innerHTML = '<div class="empty-state-mini"><i class="ri-checkbox-circle-line"></i> Todo en stock</div>';
        return;
    }
    container.innerHTML = low.slice(0, 5).map(i => `
        <div class="low-stock-item">
            <span>${escapeHtml(i.name)}</span>
            <span class="status-badge status-low"><i class="ri-alert-line"></i> ${escapeHtml(i.stock)} / ${escapeHtml(i.minStock)}</span>
        </div>
    `).join('');
}

function renderPopularRecipes(recipes) {
    const container = document.getElementById('dash-popular-recipes');
    if (recipes.length === 0) {
        container.innerHTML = '<div class="empty-state-mini"><i class="ri-book-open-line"></i> Guarda recetas para verlas aquí</div>';
        return;
    }
    const sorted = [...recipes].sort((a, b) => {
        const costA = calculateRecipeCost(a);
        const costB = calculateRecipeCost(b);
        return costB - costA;
    });
    container.innerHTML = sorted.slice(0, 5).map(r => `
        <div class="popular-recipe-item">
            <span>${escapeHtml(r.name)}</span>
            <span>${formatCurrency(calculateRecipeCost(r))}</span>
        </div>
    `).join('');
}

function calculateRecipeCost(recipe) {
    let total = 0;
    if (!recipe.sections) return 0;
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        (recipe.sections[sec] || []).forEach(i => {
            if (i.type === 'fixed') {
                total += parseFloat(i.cost) || 0;
            } else {
                const pres = parseFloat(i.pres) || 0;
                const cost = parseFloat(i.cost) || 0;
                const qty = parseFloat(i.qty) || 0;
                if (pres > 0) total += (cost / pres) * qty;
            }
        });
    });
    return total;
}

/* ═══════════════════════════════════════════════════════════
   MODULE 2: CALCULATOR (PRESERVED FROM ORIGINAL)
   ═══════════════════════════════════════════════════════════ */
function initCalculator() {
    // Business name
    const savedBusinessName = localStorage.getItem('sweetcalc_business_name') || 'Canelo Sweet';
    document.getElementById('inv-business-name').textContent = savedBusinessName;

    const busNameEl = document.getElementById('inv-business-name');
    busNameEl.addEventListener('blur', (e) => {
        const newName = e.target.textContent.trim() || 'Canelo Sweet';
        e.target.textContent = newName;
        localStorage.setItem('sweetcalc_business_name', newName);
        showToast('✅ Nombre del negocio actualizado', 'success');
    });
    busNameEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    });

    // Draft
    const draftLoaded = loadDraft();
    if (!draftLoaded) {
        addRow('ponque');
        recalcAll();
    }

    document.getElementById('recipe-name').addEventListener('input', saveDraftDebounced);

    // Add ingredient buttons
    document.querySelectorAll('.btn-add').forEach(btn => {
        btn.addEventListener('click', () => addRow(btn.dataset.section));
    });

    // Toggles
    document.getElementById('toggle-relleno').addEventListener('change', (e) => toggleSection('relleno', e.target.checked));
    document.getElementById('toggle-decoracion').addEventListener('change', (e) => toggleSection('decoracion', e.target.checked));

    // Cost + margin
    document.getElementById('rounded-cost').addEventListener('input', recalcFinal);
    document.getElementById('profit-margin').addEventListener('input', () => {
        syncMarginButtons(document.getElementById('profit-margin').value);
        recalcFinal();
    });
    document.querySelectorAll('.btn-margin').forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.dataset.margin;
            document.getElementById('profit-margin').value = val;
            syncMarginButtons(val);
            recalcFinal();
        });
    });

    // Save / Load / New
    document.getElementById('btn-save').addEventListener('click', saveRecipe);
    document.getElementById('btn-load').addEventListener('click', () => openModal());
    document.getElementById('btn-close-modal').addEventListener('click', closeModal);
    document.getElementById('btn-new').addEventListener('click', newRecipe);
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeModal();
    });

    // Invoice & Saved Quotes
    document.getElementById('btn-invoice').addEventListener('click', openInvoice);
    document.getElementById('btn-close-invoice').addEventListener('click', closeInvoice);
    document.getElementById('btn-print-invoice').addEventListener('click', () => window.print());
    document.getElementById('btn-download-pdf')?.addEventListener('click', () => exportQuoteDocument('pdf'));
    document.getElementById('btn-download-png')?.addEventListener('click', () => exportQuoteDocument('png'));
    document.getElementById('btn-download-jpg')?.addEventListener('click', () => exportQuoteDocument('jpg'));
    document.getElementById('btn-save-quote')?.addEventListener('click', () => saveCurrentQuote({ startNew: false }));
    document.getElementById('btn-save-new-quote')?.addEventListener('click', () => saveCurrentQuote({ startNew: true }));
    document.getElementById('inv-include-breakdown')?.addEventListener('change', renderInvoiceBreakdownPreview);
    document.getElementById('inv-client-name')?.addEventListener('input', autofillQuoteClientPhone);
    document.getElementById('invoice-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeInvoice();
    });

    // Saved Quotes Modal
    document.getElementById('btn-open-saved-quotes')?.addEventListener('click', openSavedQuotesModal);
    document.getElementById('btn-saved-quotes-panel')?.addEventListener('click', openSavedQuotesModal);
    document.getElementById('btn-close-quotes-modal')?.addEventListener('click', closeSavedQuotesModal);
    document.getElementById('quotes-modal-overlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeSavedQuotesModal();
    });
    document.getElementById('quotes-search')?.addEventListener('input', debounce(renderSavedQuotesList, 160));
    document.getElementById('btn-start-fresh-quote')?.addEventListener('click', () => {
        closeSavedQuotesModal();
        resetCalculatorForNewQuote(false);
        showToast('✨ Calculadora lista para un nuevo presupuesto', 'success');
    });

    // Quick pastry chips
    document.querySelectorAll('.quick-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const name = chip.dataset.name;
            const pres = chip.dataset.pres;
            const cost = chip.dataset.cost;
            const qty = chip.dataset.qty;
            addQuickIngredient(name, pres, cost, qty, 'ponque');
        });
    });

    // Quick round buttons
    document.getElementById('btn-round-exact')?.addEventListener('click', () => {
        const grandTotalText = document.getElementById('grand-total').textContent.replace('$', '').trim();
        const val = parseFloat(grandTotalText) || 0;
        document.getElementById('rounded-cost').value = val.toFixed(2);
        recalcFinal();
        showToast('🎯 Costo restaurado al valor exacto de materiales', 'info');
    });
    document.getElementById('btn-round-ceil')?.addEventListener('click', () => {
        const grandTotalText = document.getElementById('grand-total').textContent.replace('$', '').trim();
        const val = Math.ceil(parseFloat(grandTotalText) || 0);
        document.getElementById('rounded-cost').value = val.toFixed(2);
        recalcFinal();
        showToast(`⚡ Redondeado al siguiente entero: $${val.toFixed(2)}`, 'info');
    });

    // Companion tips rotation
    document.getElementById('chef-companion-pill')?.addEventListener('click', rotatePastryTip);

    renderSavedRecipes();
}

const PASTRY_TIPS = [
    "Tip: Mantén tus márgenes sobre el 30% para cubrir mermas e imprevistos de horneado.",
    "Tip: Recuerda agregar empaques, blondas y lazos en 'Decoración' para no absorber el costo.",
    "Tip: Genera presupuestos con el botón de abajo para enviar directo a tu cliente.",
    "Tip: Revisa periódicamente tu Inventario para comprar antes de que se agote la mantequilla.",
    "Tip: En días calurosos, calcula un 5% extra en cobertura para compensar el templado."
];
let currentTipIndex = 0;
function rotatePastryTip() {
    const tipEl = document.getElementById('chef-tip-text');
    if (!tipEl) return;
    currentTipIndex = (currentTipIndex + 1) % PASTRY_TIPS.length;
    tipEl.style.opacity = '0';
    setTimeout(() => {
        tipEl.textContent = PASTRY_TIPS[currentTipIndex];
        tipEl.style.opacity = '1';
    }, 150);
}

function addRow(section) {
    const tbody = document.getElementById(`tbody-${section}`);
    const tpl = document.getElementById('row-template');
    const clone = tpl.content.cloneNode(true);
    const tr = clone.querySelector('.ingredient-card');
    const allInputs = tr.querySelectorAll('.inp');
    allInputs.forEach(inp => {
        inp.addEventListener('input', () => { handleRowChange(tr); recalcAll(); });
        if (inp.tagName === 'SELECT') {
            inp.addEventListener('change', () => { handleRowChange(tr); recalcAll(); });
        }
    });
    tr.querySelector('.btn-del').addEventListener('click', () => {
        tr.classList.add('removing');
        setTimeout(() => { tr.remove(); recalcAll(); }, 200);
    });
    tbody.appendChild(tr);
}

function addQuickIngredient(name, pres, cost, qty, section = 'ponque') {
    const tbody = document.getElementById(`tbody-${section}`);
    if (!tbody) return;
    const tpl = document.getElementById('row-template');
    const clone = tpl.content.cloneNode(true);
    const tr = clone.querySelector('.ingredient-card');
    
    const nameInp = tr.querySelector('.inp-name');
    const presInp = tr.querySelector('.inp-pres');
    const costInp = tr.querySelector('.inp-cost');
    const qtyInp  = tr.querySelector('.inp-qty');
    
    if (nameInp) nameInp.value = name;
    if (presInp) presInp.value = pres;
    if (costInp) costInp.value = cost;
    if (qtyInp)  qtyInp.value  = qty;
    
    const allInputs = tr.querySelectorAll('.inp');
    allInputs.forEach(inp => {
        inp.addEventListener('input', () => { handleRowChange(tr); recalcAll(); });
        if (inp.tagName === 'SELECT') {
            inp.addEventListener('change', () => { handleRowChange(tr); recalcAll(); });
        }
    });
    tr.querySelector('.btn-del').addEventListener('click', () => {
        tr.classList.add('removing');
        setTimeout(() => { tr.remove(); recalcAll(); }, 200);
    });
    tbody.appendChild(tr);
    handleRowChange(tr);
    recalcAll();
    
    tr.classList.add('card-highlight-add');
    setTimeout(() => tr.classList.remove('card-highlight-add'), 1200);
    tr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    showToast(`✨ Añadido: ${name}`, 'success');
}

function handleRowChange(tr) {
    const type = tr.querySelector('.inp-type').value;
    const costInput = tr.querySelector('.inp-cost');
    const presInput = tr.querySelector('.inp-pres');
    const qtyInput  = tr.querySelector('.inp-qty');
    const costgrEl  = tr.querySelector('[data-field="costgr"]');
    const resultEl  = tr.querySelector('[data-field="result"]');

    const presSub = presInput ? (presInput.closest('.unit-input-group') || presInput.closest('.ing-input-sub') || presInput.closest('.ing-cell')) : null;
    const costgrSub = costgrEl ? (costgrEl.closest('.unit-cost-caption') || costgrEl.closest('.unit-cost-container') || costgrEl.closest('.ing-cell')) : null;
    const qtySub   = qtyInput ? (qtyInput.closest('.unit-input-group') || qtyInput.closest('.ing-input-sub') || qtyInput.closest('.ing-cell')) : null;

    if (type === 'fixed') {
        if (presSub) presSub.classList.add('cell-disabled');
        if (costgrSub) costgrSub.classList.add('cell-disabled');
        if (qtySub) qtySub.classList.add('cell-disabled');
        if (presInput) presInput.value = '';
        if (qtyInput) qtyInput.value = '';
        if (costgrEl) {
            costgrEl.textContent = '—';
            costgrEl.title = '';
        }
        if (costInput && parseFloat(costInput.value) < 0) costInput.value = 0;
        const cost = Math.max(0, parseFloat(costInput?.value) || 0);
        tr.dataset.rowCost = cost;
        if (resultEl) resultEl.textContent = `$${cost.toFixed(2)}`;
    } else {
        if (presSub) presSub.classList.remove('cell-disabled');
        if (costgrSub) costgrSub.classList.remove('cell-disabled');
        if (qtySub) qtySub.classList.remove('cell-disabled');
        if (costInput && parseFloat(costInput.value) < 0) costInput.value = 0;
        if (presInput && parseFloat(presInput.value) < 0) presInput.value = 0;
        if (qtyInput && parseFloat(qtyInput.value) < 0) qtyInput.value = 0;
        const cost = Math.max(0, parseFloat(costInput?.value) || 0);
        const pres = Math.max(0, parseFloat(presInput?.value) || 0);
        const qty  = Math.max(0, parseFloat(qtyInput?.value) || 0);
        let costoEnGr = 0, costoEnReceta = 0;
        if (pres > 0) costoEnGr = cost / pres;
        costoEnReceta = costoEnGr * qty;
        if (costgrEl) {
            if (costoEnGr > 0) {
                let decimals = costoEnGr >= 1 ? 2 : 4;
                costgrEl.textContent = `$${costoEnGr.toFixed(decimals)}`;
                costgrEl.title = `$${costoEnGr.toFixed(decimals)} por cada gr o unidad`;
            } else {
                costgrEl.textContent = '—';
                costgrEl.title = '';
            }
        }
        tr.dataset.rowCost = costoEnReceta;
        if (resultEl) resultEl.textContent = `$${costoEnReceta.toFixed(2)}`;
    }
}

function toggleSection(section, isEnabled) {
    const sectionEl = document.getElementById(`section-${section}`);
    const bodyEl = document.getElementById(`content-${section}`);
    const disabledMsg = document.getElementById(`disabled-${section}`);
    if (isEnabled) {
        sectionEl.classList.remove('disabled');
        bodyEl.classList.remove('hidden');
        disabledMsg.classList.add('hidden');
    } else {
        sectionEl.classList.add('disabled');
        bodyEl.classList.add('hidden');
        disabledMsg.classList.remove('hidden');
    }
    recalcAll();
}

function recalcAll() {
    const sections = ['ponque', 'relleno', 'decoracion'];
    let grandTotal = 0;
    sections.forEach(sec => {
        let sectionSum = 0;
        document.querySelectorAll(`#tbody-${sec} .ingredient-card`).forEach(row => {
            sectionSum += parseFloat(row.dataset.rowCost || 0);
        });
        updateTextWithPulse(`sub-${sec}`, sectionSum.toFixed(2));
        updateTextWithPulse(`sum-${sec}`, `$${sectionSum.toFixed(2)}`);
        const isActive = sec === 'ponque' || isSectionEnabled(sec);
        const breakdownRow = document.getElementById(`row-${sec}`);
        if (breakdownRow) breakdownRow.classList.toggle('off', !isActive);
        if (isActive) grandTotal += sectionSum;
    });
    updateTextWithPulse('grand-total', `$${grandTotal.toFixed(2)}`);
    updateTextWithPulse('db-cost-val', `$${grandTotal.toFixed(2)}`);
    const roundedInput = document.getElementById('rounded-cost');
    if (document.activeElement !== roundedInput) {
        roundedInput.value = grandTotal.toFixed(2);
    }
    recalcFinal();
}

function updateProfitGauge(margin, base, profit) {
    const gauge = document.getElementById('profit-gauge');
    const icon = document.getElementById('gauge-icon');
    const title = document.getElementById('gauge-title');
    const desc = document.getElementById('gauge-desc');
    if (!gauge || !icon || !title || !desc) return;
    
    gauge.classList.remove('gauge-tight', 'gauge-healthy', 'gauge-super', 'gauge-zero');
    
    if (base <= 0) {
        gauge.classList.add('gauge-zero');
        icon.textContent = '🧁';
        title.textContent = 'Calculando Receta...';
        desc.textContent = 'Agrega ingredientes para evaluar la rentabilidad';
    } else if (margin < 20) {
        gauge.classList.add('gauge-tight');
        icon.textContent = '🍓';
        title.textContent = `Margen Ajustado (${margin}%)`;
        desc.textContent = `Ganancia: $${profit.toFixed(2)}. Mínimo margen de seguridad ante imprevistos.`;
    } else if (margin <= 38) {
        gauge.classList.add('gauge-healthy');
        icon.textContent = '🍯';
        title.textContent = `Margen Dulce & Saludable (${margin}%)`;
        desc.textContent = `Ganancia: $${profit.toFixed(2)}. Excelente equilibrio para repostería artesanal.`;
    } else {
        gauge.classList.add('gauge-super');
        icon.textContent = '👑';
        title.textContent = `¡Super Rentable! (${margin}%)`;
        desc.textContent = `Ganancia: $${profit.toFixed(2)}. Alto retorno y rentabilidad premium.`;
    }
}

function recalcFinal() {
    if (parseFloat(document.getElementById('rounded-cost').value) < 0) document.getElementById('rounded-cost').value = 0;
    if (parseFloat(document.getElementById('profit-margin').value) < 0) document.getElementById('profit-margin').value = 0;
    const base = Math.max(0, parseFloat(document.getElementById('rounded-cost').value) || 0);
    const margin = Math.max(0, parseFloat(document.getElementById('profit-margin').value) || 0);
    const profit = base * (margin / 100);
    const finalPrice = base + profit;
    updateTextWithPulse('final-price', `$${finalPrice.toFixed(2)}`);
    updateTextWithPulse('db-price-val', `$${finalPrice.toFixed(2)}`);
    updateTextWithPulse('db-margin-val', `${margin}%`);
    const costDisplay = document.getElementById('sum-cost-display');
    const profitDisplay = document.getElementById('sum-profit-display');
    if (costDisplay) costDisplay.textContent = `$${base.toFixed(2)}`;
    if (profitDisplay) profitDisplay.textContent = `+$${profit.toFixed(2)}`;

    const hintEl = document.getElementById('final-hint');
    if (hintEl) {
        if (base > 0 && margin > 0) {
            hintEl.textContent = `Inversión $${base.toFixed(2)} + ${margin}% Ganancia ($${profit.toFixed(2)})`;
        } else {
            hintEl.textContent = 'Ingresa costos y margen para ver la ganancia';
        }
    }
    updateProfitGauge(margin, base, profit);
    saveDraftDebounced();
}

function isSectionEnabled(section) {
    const toggle = document.getElementById(`toggle-${section}`);
    return toggle ? toggle.checked : true;
}

function syncMarginButtons(value) {
    document.querySelectorAll('.btn-margin').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.margin === String(value));
    });
}

function newRecipe() {
    if (!confirm('¿Crear una nueva receta? Se perderán los datos no guardados.')) return;
    localStorage.removeItem(DRAFT_KEY);
    document.getElementById('recipe-name').value = '';
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        document.getElementById(`tbody-${sec}`).innerHTML = '';
    });
    document.getElementById('toggle-relleno').checked = true;
    document.getElementById('toggle-decoracion').checked = true;
    toggleSection('relleno', true);
    toggleSection('decoracion', true);
    document.getElementById('profit-margin').value = 30;
    syncMarginButtons(30);
    addRow('ponque');
    recalcAll();
    showToast('✨ Nueva receta creada', 'success');
}

// Save / Load / Delete recipes
function getSavedRecipes() {
    return localRecipes;
}

function saveRecipe() {
    const name = document.getElementById('recipe-name').value.trim();
    if (!name) { showToast('⚠️ Ingresa un nombre para la receta', 'warning'); document.getElementById('recipe-name').focus(); return; }
    
    const recipes = getSavedRecipes();
    const existing = recipes.find(r => r.name.toLowerCase() === name.toLowerCase());
    if (existing) {
        if (!confirm('Ya existe una receta con ese nombre. ¿Sobreescribir?')) return;
    }
    
    const recipeId = existing ? existing.id : generateId();
    const data = {
        id: recipeId, name, date: getToday(),
        margin: document.getElementById('profit-margin').value,
        roundedCost: document.getElementById('rounded-cost').value,
        toggles: { relleno: document.getElementById('toggle-relleno').checked, decoracion: document.getElementById('toggle-decoracion').checked },
        sections: {}
    };
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        data.sections[sec] = [];
        document.querySelectorAll(`#tbody-${sec} .ingredient-card`).forEach(row => {
            const nameVal = row.querySelector('.inp-name').value;
            if (!nameVal) return;
            data.sections[sec].push({
                name: nameVal, type: row.querySelector('.inp-type').value,
                pres: row.querySelector('.inp-pres').value, cost: row.querySelector('.inp-cost').value,
                qty: row.querySelector('.inp-qty').value,
            });
        });
    });

    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("recipes").doc(recipeId).set(data)
            .then(() => {
                showToast('✅ Receta guardada exitosamente en la nube', 'success');
                renderSavedRecipes();
                refreshRecipesCatalog();
                refreshDashboard();
            })
            .catch(err => {
                console.error("Error al guardar receta en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error en nube: ${reason}`, 'error');
                // Fallback: save locally so no data is lost
                fallbackLocalSave(STORAGE_KEY, localRecipes, data, 'Receta');
                renderSavedRecipes();
                refreshRecipesCatalog();
                refreshDashboard();
            });
    } else {
        const localRecipesList = getLocalRecipes();
        const existingIdx = localRecipesList.findIndex(r => r.id === recipeId);
        if (existingIdx >= 0) {
            localRecipesList[existingIdx] = data;
        } else {
            localRecipesList.push(data);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localRecipesList));
        localRecipes = localRecipesList;
        renderSavedRecipes();
        refreshRecipesCatalog();
        refreshDashboard();
        showToast('✅ Receta guardada localmente', 'success');
    }
}

function loadRecipe(recipe) {
    document.getElementById('recipe-name').value = recipe.name;
    document.getElementById('profit-margin').value = recipe.margin || 30;
    syncMarginButtons(recipe.margin || 30);
    if (recipe.toggles) {
        document.getElementById('toggle-relleno').checked = recipe.toggles.relleno ?? true;
        document.getElementById('toggle-decoracion').checked = recipe.toggles.decoracion ?? true;
        toggleSection('relleno', recipe.toggles.relleno ?? true);
        toggleSection('decoracion', recipe.toggles.decoracion ?? true);
    }
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        const tbody = document.getElementById(`tbody-${sec}`);
        tbody.innerHTML = '';
        if (recipe.sections[sec]?.length > 0) {
            recipe.sections[sec].forEach(item => {
                addRow(sec);
                const tr = tbody.lastElementChild;
                tr.querySelector('.inp-name').value = item.name || '';
                tr.querySelector('.inp-type').value = item.type || 'formula';
                tr.querySelector('.inp-pres').value = item.pres || '';
                tr.querySelector('.inp-cost').value = item.cost || '';
                tr.querySelector('.inp-qty').value  = item.qty  || '';
                handleRowChange(tr);
            });
        }
    });
    recalcAll();
    if (recipe.roundedCost) { document.getElementById('rounded-cost').value = recipe.roundedCost; recalcFinal(); }
    closeModal();
    showToast(`📂 Receta "${recipe.name}" cargada`, 'success');
}

function deleteRecipe(id) {
    if (!confirm('¿Eliminar esta receta?')) return;
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("recipes").doc(id).delete()
            .then(() => {
                showToast('🗑️ Receta eliminada de la nube', 'success');
            })
            .catch(err => {
                console.error("Error al eliminar receta en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error al eliminar: ${reason}`, 'error');
            });
    } else {
        const localRecipesList = getLocalRecipes().filter(r => r.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localRecipesList));
        localRecipes = localRecipesList;
        renderSavedRecipes();
        refreshRecipesCatalog();
        refreshDashboard();
        showToast('🗑️ Receta eliminada localmente', 'success');
    }
}

function renderSavedRecipes() {
    const recipes = getSavedRecipes();
    const list = document.getElementById('recipes-list');
    list.innerHTML = '';
    if (recipes.length === 0) {
        list.innerHTML = '<li class="recipes-empty">No hay recetas guardadas aún.</li>';
        return;
    }
    recipes.forEach(r => {
        const li = document.createElement('li');
        li.className = 'recipe-card';
        li.innerHTML = `
            <div><h3>${escapeHtml(r.name)}</h3><p><i class="ri-calendar-line"></i> ${escapeHtml(r.date)}</p></div>
            <div class="recipe-card-actions">
                <button class="btn-card-load"><i class="ri-folder-open-line"></i> Cargar</button>
                <button class="btn-card-del"><i class="ri-delete-bin-6-line"></i></button>
            </div>`;
        li.querySelector('.btn-card-load').addEventListener('click', () => loadRecipe(r));
        li.querySelector('.btn-card-del').addEventListener('click', () => deleteRecipe(r.id));
        list.appendChild(li);
    });
}

// Draft
function saveDraft() {
    const data = {
        name: document.getElementById('recipe-name').value.trim(),
        margin: document.getElementById('profit-margin').value,
        roundedCost: document.getElementById('rounded-cost').value,
        toggles: { relleno: document.getElementById('toggle-relleno').checked, decoracion: document.getElementById('toggle-decoracion').checked },
        sections: {}
    };
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        data.sections[sec] = [];
        document.querySelectorAll(`#tbody-${sec} .ingredient-card`).forEach(row => {
            data.sections[sec].push({
                name: row.querySelector('.inp-name').value, type: row.querySelector('.inp-type').value,
                pres: row.querySelector('.inp-pres').value, cost: row.querySelector('.inp-cost').value,
                qty: row.querySelector('.inp-qty').value,
            });
        });
    });
    localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
}

function loadDraft() {
    try {
        const draftStr = localStorage.getItem(DRAFT_KEY);
        if (!draftStr) return false;
        const draft = JSON.parse(draftStr);
        let hasData = false;
        ['ponque', 'relleno', 'decoracion'].forEach(sec => {
            if (draft.sections && draft.sections[sec] && draft.sections[sec].length > 0) hasData = true;
        });
        if (!hasData) return false;
        document.getElementById('recipe-name').value = draft.name || '';
        document.getElementById('profit-margin').value = draft.margin || 30;
        syncMarginButtons(draft.margin || 30);
        if (draft.toggles) {
            document.getElementById('toggle-relleno').checked = draft.toggles.relleno ?? true;
            document.getElementById('toggle-decoracion').checked = draft.toggles.decoracion ?? true;
            toggleSection('relleno', draft.toggles.relleno ?? true);
            toggleSection('decoracion', draft.toggles.decoracion ?? true);
        }
        ['ponque', 'relleno', 'decoracion'].forEach(sec => {
            const tbody = document.getElementById(`tbody-${sec}`);
            tbody.innerHTML = '';
            if (draft.sections && draft.sections[sec] && draft.sections[sec].length > 0) {
                draft.sections[sec].forEach(item => {
                    addRow(sec);
                    const tr = tbody.lastElementChild;
                    tr.querySelector('.inp-name').value = item.name || '';
                    tr.querySelector('.inp-type').value = item.type || 'formula';
                    tr.querySelector('.inp-pres').value = item.pres || '';
                    tr.querySelector('.inp-cost').value = item.cost || '';
                    tr.querySelector('.inp-qty').value  = item.qty  || '';
                    handleRowChange(tr);
                });
            }
        });
        recalcAll();
        if (draft.roundedCost) { document.getElementById('rounded-cost').value = draft.roundedCost; recalcFinal(); }
        return true;
    } catch (e) { console.error("Error al cargar borrador:", e); return false; }
}

// Modals
function openModal() { renderSavedRecipes(); document.getElementById('modal-overlay').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }

// ═══════════════════════════════════════════════════════════
// QUOTES / PRESUPUESTOS (FIXED PDF + PNG/JPG + SAVE & NEW)
// ═══════════════════════════════════════════════════════════
let currentQuoteContext = {
    id: null,
    mode: 'quote',
    number: null,
    breakdown: null,
    recipeSnapshot: null
};

function getSavedQuotes() {
    return localQuotes;
}

function updateSavedQuotesBadge() {
    const badge = document.getElementById('saved-quotes-count');
    if (badge) badge.textContent = String(localQuotes.length || 0);
}

function refreshClientsDatalist() {
    const dl = document.getElementById('inv-clients-datalist');
    if (!dl) return;
    const clients = getClients();
    dl.innerHTML = clients.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.phone || '')}</option>`).join('');
}

function autofillQuoteClientPhone() {
    const nameInput = document.getElementById('inv-client-name');
    const phoneInput = document.getElementById('inv-client-phone');
    if (!nameInput || !phoneInput) return;
    const typed = nameInput.value.trim().toLowerCase();
    if (!typed) return;
    const match = getClients().find(c => (c.name || '').toLowerCase() === typed);
    if (match && match.phone && !phoneInput.value.trim()) {
        phoneInput.value = match.phone;
    }
}

function captureCurrentCalculatorSnapshot() {
    const sections = {};
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        sections[sec] = [];
        document.querySelectorAll(`#tbody-${sec} .ingredient-card`).forEach(row => {
            const nameVal = row.querySelector('.inp-name')?.value || '';
            const presVal = row.querySelector('.inp-pres')?.value || '';
            const costVal = row.querySelector('.inp-cost')?.value || '';
            const qtyVal = row.querySelector('.inp-qty')?.value || '';
            if (!nameVal && !costVal && !qtyVal) return;
            sections[sec].push({
                name: nameVal,
                type: row.querySelector('.inp-type')?.value || 'formula',
                pres: presVal,
                cost: costVal,
                qty: qtyVal
            });
        });
    });

    const parseMoney = (id) => {
        const el = document.getElementById(id);
        return el ? (parseFloat(el.textContent.replace(/[^0-9.-]/g, '')) || 0) : 0;
    };

    const toggles = {
        relleno: document.getElementById('toggle-relleno')?.checked ?? true,
        decoracion: document.getElementById('toggle-decoracion')?.checked ?? true
    };

    return {
        name: document.getElementById('recipe-name')?.value.trim() || '',
        margin: document.getElementById('profit-margin')?.value || '30',
        roundedCost: document.getElementById('rounded-cost')?.value || '0.00',
        toggles,
        sections,
        breakdown: {
            ponque: parseMoney('sum-ponque'),
            relleno: toggles.relleno ? parseMoney('sum-relleno') : 0,
            decoracion: toggles.decoracion ? parseMoney('sum-decoracion') : 0,
            materialsTotal: parseMoney('grand-total')
        }
    };
}

function renderInvoiceBreakdownPreview() {
    const checkbox = document.getElementById('inv-include-breakdown');
    const box = document.getElementById('inv-breakdown-preview');
    if (!checkbox || !box) return;
    const bd = currentQuoteContext.breakdown;
    if (!checkbox.checked || !bd) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }
    const rows = [];
    if (bd.ponque > 0) rows.push({ label: 'Ponqué / Bizcocho', value: bd.ponque });
    if (bd.relleno > 0) rows.push({ label: 'Relleno', value: bd.relleno });
    if (bd.decoracion > 0) rows.push({ label: 'Decoración y Empaque', value: bd.decoracion });
    if (rows.length === 0) {
        box.classList.add('hidden');
        return;
    }
    box.innerHTML = rows.map(r => `
        <div class="inv-breakdown-line">
            <span>${escapeHtml(r.label)}</span>
            <strong class="data-mono">${formatCurrency(r.value)}</strong>
        </div>
    `).join('');
    box.classList.remove('hidden');
}

function getNextInvoiceNumber() {
    let count = parseInt(localStorage.getItem(INVOICE_COUNTER_KEY)) || 0;
    count++; localStorage.setItem(INVOICE_COUNTER_KEY, count);
    return String(count).padStart(4, '0');
}

function getFinalPrice() {
    const base = parseFloat(document.getElementById('rounded-cost').value) || 0;
    const margin = parseFloat(document.getElementById('profit-margin').value) || 0;
    return base + base * (margin / 100);
}

function openInvoice() {
    const finalPrice = getFinalPrice();
    if (finalPrice <= 0) { showToast('⚠️ El precio de venta es $0. Agrega ingredientes primero.', 'warning'); return; }

    refreshClientsDatalist();
    const snap = captureCurrentCalculatorSnapshot();
    const quoteNumber = getNextInvoiceNumber();

    currentQuoteContext = {
        id: null,
        mode: 'quote',
        number: quoteNumber,
        breakdown: snap.breakdown,
        recipeSnapshot: snap
    };

    const toolbarTitle = document.querySelector('.invoice-toolbar-left h3');
    if (toolbarTitle) toolbarTitle.innerHTML = `<i class="ri-file-list-3-line"></i> Vista Previa del Presupuesto`;

    const brandSub = document.querySelector('.inv-brand-sub');
    if (brandSub) brandSub.textContent = 'Presupuesto de Pastelería';

    const metaLabel = document.querySelector('.inv-meta-row:first-child .inv-meta-label');
    if (metaLabel) metaLabel.textContent = 'Presupuesto N°';

    document.getElementById('inv-number').textContent = quoteNumber;
    document.getElementById('inv-date').textContent = new Date().toLocaleDateString('es-VE', { day: '2-digit', month: 'long', year: 'numeric' });
    document.getElementById('inv-desc').value = snap.name || '';
    document.getElementById('inv-total').textContent = formatCurrency(finalPrice);
    document.getElementById('inv-client-name').value = '';
    document.getElementById('inv-client-phone').value = '';
    const validInput = document.getElementById('inv-valid-until');
    if (validInput) validInput.value = 'Válido por 7 días';
    document.getElementById('inv-notes-input').value = '';

    const breakdownToggle = document.getElementById('inv-include-breakdown');
    if (breakdownToggle) {
        breakdownToggle.checked = false;
        breakdownToggle.closest('.inv-breakdown-toggle')?.classList.remove('hidden');
    }
    renderInvoiceBreakdownPreview();

    document.getElementById('btn-save-quote')?.classList.remove('hidden');
    document.getElementById('btn-save-new-quote')?.classList.remove('hidden');

    document.getElementById('invoice-overlay').classList.remove('hidden');
}

function closeInvoice() { document.getElementById('invoice-overlay').classList.add('hidden'); }

function resetCalculatorForNewQuote(showConfirm = false) {
    if (showConfirm && !confirm('¿Limpiar la calculadora para empezar un nuevo presupuesto?')) return;
    localStorage.removeItem(DRAFT_KEY);
    const nameEl = document.getElementById('recipe-name');
    if (nameEl) nameEl.value = '';
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        const tbody = document.getElementById(`tbody-${sec}`);
        if (tbody) tbody.innerHTML = '';
    });
    const tRelleno = document.getElementById('toggle-relleno');
    const tDeco = document.getElementById('toggle-decoracion');
    if (tRelleno) tRelleno.checked = true;
    if (tDeco) tDeco.checked = true;
    toggleSection('relleno', true);
    toggleSection('decoracion', true);
    const marginEl = document.getElementById('profit-margin');
    if (marginEl) marginEl.value = 30;
    syncMarginButtons(30);
    const roundedEl = document.getElementById('rounded-cost');
    if (roundedEl) roundedEl.value = '0.00';
    addRow('ponque');
    recalcAll();
    currentQuoteContext = { id: null, mode: 'quote', number: null, breakdown: null, recipeSnapshot: null };
}

function saveCurrentQuote({ startNew = false } = {}) {
    const businessName = (document.getElementById('inv-business-name')?.textContent || 'Canelo Sweet').trim();
    const number = (document.getElementById('inv-number')?.textContent || getNextInvoiceNumber()).trim();
    const dateText = (document.getElementById('inv-date')?.textContent || getToday()).trim();
    const clientName = (document.getElementById('inv-client-name')?.value || '').trim() || 'Cliente General';
    const clientPhone = (document.getElementById('inv-client-phone')?.value || '').trim();
    const validUntil = (document.getElementById('inv-valid-until')?.value || '').trim();
    const description = (document.getElementById('inv-desc')?.value || '').trim() || 'Pedido de Pastelería';
    const notes = (document.getElementById('inv-notes-input')?.value || '').trim();
    const totalText = (document.getElementById('inv-total')?.textContent || '$0.00').trim();
    const totalNumber = parseFloat(totalText.replace(/[^0-9.-]/g, '')) || 0;
    const includeBreakdown = !!document.getElementById('inv-include-breakdown')?.checked;

    const quoteId = currentQuoteContext.id || generateId();
    const quoteData = {
        id: quoteId,
        number,
        dateText,
        createdAt: new Date().toISOString(),
        businessName,
        clientName,
        clientPhone,
        validUntil,
        description,
        notes,
        total: totalNumber,
        includeBreakdown,
        breakdown: currentQuoteContext.breakdown || null,
        recipeSnapshot: currentQuoteContext.recipeSnapshot || captureCurrentCalculatorSnapshot()
    };

    currentQuoteContext.id = quoteId;

    const persistLocal = () => {
        const list = getLocalQuotes();
        const idx = list.findIndex(q => q.id === quoteId);
        if (idx >= 0) list[idx] = quoteData;
        else list.unshift(quoteData);
        localStorage.setItem(QUOTES_KEY, JSON.stringify(list));
        localQuotes = list;
        updateSavedQuotesBadge();
    };

    const finishFlow = (msg) => {
        if (startNew) {
            closeInvoice();
            resetCalculatorForNewQuote(false);
            showToast(`✅ Presupuesto #${number} guardado. ¡Listo para empezar uno nuevo!`, 'success');
        } else {
            showToast(msg, 'success');
        }
    };

    persistLocal();
    finishFlow(useFirebase && currentUser ? `✅ Presupuesto #${number} guardado` : `✅ Presupuesto #${number} guardado localmente`);

    if (useFirebase && currentUser) {
        if (!ensureFirebaseAuth()) return;
        db.collection("quotes").doc(quoteId).set(quoteData)
            .catch(err => {
                console.error("Error guardando presupuesto en Firestore:", err);
                showToast(`⚠️ Guardado localmente (sin sincronización nube)`, 'warning');
            });
    }
}

function openSavedQuotesModal() {
    renderSavedQuotesList();
    document.getElementById('quotes-modal-overlay')?.classList.remove('hidden');
}

function closeSavedQuotesModal() {
    document.getElementById('quotes-modal-overlay')?.classList.add('hidden');
}

function renderSavedQuotesList() {
    const listEl = document.getElementById('saved-quotes-list');
    if (!listEl) return;
    const term = (document.getElementById('quotes-search')?.value || '').trim().toLowerCase();
    const quotes = [...getSavedQuotes()].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const filtered = term
        ? quotes.filter(q =>
            (q.clientName || '').toLowerCase().includes(term) ||
            (q.description || '').toLowerCase().includes(term) ||
            (q.number || '').toLowerCase().includes(term))
        : quotes;

    if (filtered.length === 0) {
        listEl.innerHTML = `<li class="recipes-empty">${term ? 'No se encontraron presupuestos con esa búsqueda.' : 'No hay presupuestos guardados aún. Genera un presupuesto y pulsa «Guardar».'}</li>`;
        return;
    }

    listEl.innerHTML = filtered.map(q => `
        <li class="quote-card">
            <div class="quote-card-info">
                <div class="quote-card-top">
                    <span class="quote-num-badge">#${escapeHtml(q.number || '0000')}</span>
                    <h3>${escapeHtml(q.clientName || 'Cliente General')}</h3>
                </div>
                <div class="quote-card-desc">${escapeHtml(q.description || 'Sin descripción')}</div>
                <div class="quote-card-meta">
                    <span><i class="ri-calendar-line"></i> ${escapeHtml(q.dateText || '')}</span>
                    ${q.clientPhone ? `<span><i class="ri-phone-line"></i> ${escapeHtml(q.clientPhone)}</span>` : ''}
                </div>
            </div>
            <div class="quote-card-right">
                <span class="quote-card-price">${formatCurrency(q.total)}</span>
                <div class="quote-card-actions">
                    <button type="button" class="btn btn-primary btn-sm" data-quote-open="${escapeHtml(q.id)}" title="Abrir y descargar PDF/PNG/JPG"><i class="ri-file-list-3-line"></i> Ver / Exportar</button>
                    ${q.recipeSnapshot ? `<button type="button" class="btn btn-secondary btn-sm" data-quote-load="${escapeHtml(q.id)}" title="Cargar costos en calculadora"><i class="ri-calculator-line"></i> Editar Costos</button>` : ''}
                    <button type="button" class="btn-card-del" data-quote-del="${escapeHtml(q.id)}" title="Eliminar presupuesto"><i class="ri-delete-bin-6-line"></i></button>
                </div>
            </div>
        </li>
    `).join('');

    listEl.querySelectorAll('[data-quote-open]').forEach(btn => {
        btn.addEventListener('click', () => openSavedQuotePreview(btn.dataset.quoteOpen));
    });
    listEl.querySelectorAll('[data-quote-load]').forEach(btn => {
        btn.addEventListener('click', () => loadQuoteIntoCalculator(btn.dataset.quoteLoad));
    });
    listEl.querySelectorAll('[data-quote-del]').forEach(btn => {
        btn.addEventListener('click', () => deleteSavedQuote(btn.dataset.quoteDel));
    });
}

function openSavedQuotePreview(id) {
    const q = getSavedQuotes().find(item => item.id === id);
    if (!q) return;
    closeSavedQuotesModal();
    refreshClientsDatalist();

    currentQuoteContext = {
        id: q.id,
        mode: 'quote',
        number: q.number,
        breakdown: q.breakdown || null,
        recipeSnapshot: q.recipeSnapshot || null
    };

    const toolbarTitle = document.querySelector('.invoice-toolbar-left h3');
    if (toolbarTitle) toolbarTitle.innerHTML = `<i class="ri-file-list-3-line"></i> Presupuesto #${escapeHtml(q.number || '')}`;
    const brandSub = document.querySelector('.inv-brand-sub');
    if (brandSub) brandSub.textContent = 'Presupuesto de Pastelería';
    const metaLabel = document.querySelector('.inv-meta-row:first-child .inv-meta-label');
    if (metaLabel) metaLabel.textContent = 'Presupuesto N°';

    if (q.businessName) document.getElementById('inv-business-name').textContent = q.businessName;
    document.getElementById('inv-number').textContent = q.number || '—';
    document.getElementById('inv-date').textContent = q.dateText || getToday();
    document.getElementById('inv-client-name').value = q.clientName || '';
    document.getElementById('inv-client-phone').value = q.clientPhone || '';
    const validInput = document.getElementById('inv-valid-until');
    if (validInput) validInput.value = q.validUntil || '';
    document.getElementById('inv-desc').value = q.description || '';
    document.getElementById('inv-total').textContent = formatCurrency(q.total);
    document.getElementById('inv-notes-input').value = q.notes || '';

    const breakdownToggle = document.getElementById('inv-include-breakdown');
    if (breakdownToggle) {
        breakdownToggle.checked = !!q.includeBreakdown;
        breakdownToggle.closest('.inv-breakdown-toggle')?.classList.toggle('hidden', !q.breakdown);
    }
    renderInvoiceBreakdownPreview();

    document.getElementById('btn-save-quote')?.classList.remove('hidden');
    document.getElementById('btn-save-new-quote')?.classList.remove('hidden');

    document.getElementById('invoice-overlay').classList.remove('hidden');
}

function loadQuoteIntoCalculator(id) {
    const q = getSavedQuotes().find(item => item.id === id);
    if (!q || !q.recipeSnapshot) return;
    closeSavedQuotesModal();
    loadRecipe({
        name: q.recipeSnapshot.name || q.description || '',
        margin: q.recipeSnapshot.margin || 30,
        roundedCost: q.recipeSnapshot.roundedCost,
        toggles: q.recipeSnapshot.toggles,
        sections: q.recipeSnapshot.sections || {}
    });
    currentQuoteContext.id = q.id;
    currentQuoteContext.number = q.number;
    navigateTo('calculator');
    showToast(`📂 Costos del presupuesto #${q.number} cargados`, 'success');
}

function deleteSavedQuote(id) {
    if (!confirm('¿Eliminar este presupuesto guardado?')) return;
    const removeLocal = () => {
        const next = getLocalQuotes().filter(q => q.id !== id);
        localStorage.setItem(QUOTES_KEY, JSON.stringify(next));
        localQuotes = next;
        updateSavedQuotesBadge();
        renderSavedQuotesList();
    };
    if (useFirebase && currentUser) {
        if (!ensureFirebaseAuth()) return;
        db.collection("quotes").doc(id).delete()
            .then(() => {
                removeLocal();
                showToast('🗑️ Presupuesto eliminado', 'success');
            })
            .catch(err => {
                console.error("Error eliminando presupuesto:", err);
                removeLocal();
                showToast('🗑️ Presupuesto eliminado localmente', 'warning');
            });
    } else {
        removeLocal();
        showToast('🗑️ Presupuesto eliminado', 'success');
    }
}

// ── Shared High-DPI Export Engine (PDF / PNG / JPG) ──
function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, 400);
}

function sanitizeFileSlug(text) {
    return String(text || 'CaneloSweet')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'CaneloSweet';
}

async function renderMarkupToExport(htmlMarkup, fileBaseName, format = 'pdf') {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-12000px;top:0;width:800px;background:#ffffff;color:#1E2438;z-index:-1;pointer-events:none;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;';
    host.innerHTML = htmlMarkup;
    document.body.appendChild(host);

    try {
        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }
        const imgs = Array.from(host.querySelectorAll('img'));
        await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
            img.onload = res;
            img.onerror = res;
        })));

        const [{ default: html2canvas }] = await Promise.all([import('html2canvas')]);
        const target = host.firstElementChild || host;
        const canvas = await html2canvas(target, {
            scale: 2.5,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
            width: target.scrollWidth,
            height: target.scrollHeight,
            windowWidth: 800
        });

        if (format === 'png') {
            await new Promise((resolve, reject) => {
                canvas.toBlob(blob => {
                    if (!blob) return reject(new Error('No se pudo generar el PNG'));
                    triggerBlobDownload(blob, `${fileBaseName}.png`);
                    resolve();
                }, 'image/png');
            });
            return;
        }

        if (format === 'jpg') {
            const jpgCanvas = document.createElement('canvas');
            jpgCanvas.width = canvas.width;
            jpgCanvas.height = canvas.height;
            const ctx = jpgCanvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
            ctx.drawImage(canvas, 0, 0);
            await new Promise((resolve, reject) => {
                jpgCanvas.toBlob(blob => {
                    if (!blob) return reject(new Error('No se pudo generar el JPG'));
                    triggerBlobDownload(blob, `${fileBaseName}.jpg`);
                    resolve();
                }, 'image/jpeg', 0.95);
            });
            return;
        }

        // PDF (Crisp A4 Portrait with clean margins & automatic multi-page slicing)
        const { jsPDF } = await import('jspdf');
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 10;
        const usableWidth = pageWidth - margin * 2;
        const usableHeight = pageHeight - margin * 2;
        const totalImgHeightMm = (canvas.height * usableWidth) / canvas.width;

        if (totalImgHeightMm <= usableHeight) {
            const imgData = canvas.toDataURL('image/png');
            pdf.addImage(imgData, 'PNG', margin, margin, usableWidth, totalImgHeightMm, undefined, 'FAST');
        } else {
            const pxPerMm = canvas.width / usableWidth;
            const pageSliceHeightPx = Math.floor(usableHeight * pxPerMm);
            let offsetY = 0;
            let pageIndex = 0;
            while (offsetY < canvas.height) {
                const sliceHeight = Math.min(pageSliceHeightPx, canvas.height - offsetY);
                const sliceCanvas = document.createElement('canvas');
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = sliceHeight;
                const sCtx = sliceCanvas.getContext('2d');
                sCtx.fillStyle = '#ffffff';
                sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                sCtx.drawImage(canvas, 0, offsetY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
                if (pageIndex > 0) pdf.addPage();
                const sliceHeightMm = (sliceHeight * usableWidth) / canvas.width;
                pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, sliceHeightMm, undefined, 'FAST');
                offsetY += sliceHeight;
                pageIndex++;
            }
        }
        pdf.save(`${fileBaseName}.pdf`);
    } finally {
        document.body.removeChild(host);
    }
}

async function exportQuoteDocument(format = 'pdf') {
    const btnMap = {
        pdf: document.getElementById('btn-download-pdf'),
        png: document.getElementById('btn-download-png'),
        jpg: document.getElementById('btn-download-jpg')
    };
    const activeBtn = btnMap[format];
    const origHtml = activeBtn ? activeBtn.innerHTML : '';

    try {
        if (activeBtn) {
            activeBtn.disabled = true;
            activeBtn.innerHTML = `<i class="ri-loader-4-line"></i> Generando...`;
        }

        const businessName = (document.getElementById('inv-business-name')?.textContent || 'Canelo Sweet').trim();
        const brandSub = (document.querySelector('.inv-brand-sub')?.textContent || 'Presupuesto de Pastelería').trim();
        const metaLabel = (document.querySelector('.inv-meta-row:first-child .inv-meta-label')?.textContent || 'Presupuesto N°').trim();
        const quoteNumber = (document.getElementById('inv-number')?.textContent || '0001').trim();
        const quoteDate = (document.getElementById('inv-date')?.textContent || getToday()).trim();
        const clientName = (document.getElementById('inv-client-name')?.value || '').trim() || 'Cliente';
        const clientPhone = (document.getElementById('inv-client-phone')?.value || '').trim();
        const validUntil = (document.getElementById('inv-valid-until')?.value || '').trim();
        const description = (document.getElementById('inv-desc')?.value || '').trim() || 'Elaboración de pedido artesanal de pastelería.';
        const notes = (document.getElementById('inv-notes-input')?.value || '').trim();
        const totalStr = (document.getElementById('inv-total')?.textContent || '$0.00').trim();
        const includeBreakdown = !!document.getElementById('inv-include-breakdown')?.checked && currentQuoteContext.breakdown;

        let breakdownHtml = '';
        if (includeBreakdown) {
            const bd = currentQuoteContext.breakdown;
            const rows = [];
            if (bd.ponque > 0) rows.push(['Ponqué / Bizcocho', formatCurrency(bd.ponque)]);
            if (bd.relleno > 0) rows.push(['Relleno', formatCurrency(bd.relleno)]);
            if (bd.decoracion > 0) rows.push(['Decoración y Empaque', formatCurrency(bd.decoracion)]);
            if (rows.length > 0) {
                breakdownHtml = `
                    <div style="margin-bottom:24px;border:1px solid #E5E8F4;border-radius:14px;overflow:hidden;">
                        <div style="background:#F7F8FC;padding:10px 18px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#5B6380;border-bottom:1px solid #E5E8F4;">
                            Resumen de Secciones
                        </div>
                        <div style="padding:12px 18px;">
                            ${rows.map(([lbl, val], idx) => `
                                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;${idx < rows.length - 1 ? 'border-bottom:1px dashed #E5E8F4;' : ''}font-size:14px;color:#2B2D42;">
                                    <span>${escapeHtml(lbl)}</span>
                                    <strong style="font-family:Outfit,sans-serif;color:#4E54A6;">${escapeHtml(val)}</strong>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }
        }

        const markup = `
            <div style="width:800px;background:#ffffff;color:#1E2438;padding:44px 48px;box-sizing:border-box;font-family:Inter,-apple-system,sans-serif;">
                <div style="height:6px;border-radius:6px;background:linear-gradient(90deg,#696FC7,#D98897,#F5D3C4);margin-bottom:28px;"></div>

                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;padding-bottom:24px;border-bottom:2px solid #E8EAF6;margin-bottom:26px;">
                    <div style="display:flex;align-items:center;gap:16px;">
                        <img src="/logo-main.png" alt="Logo" style="width:60px;height:60px;border-radius:16px;object-fit:cover;border:2px solid #E8EAF6;">
                        <div>
                            <div style="font-family:Outfit,sans-serif;font-size:28px;font-weight:800;color:#4E54A6;line-height:1.1;">${escapeHtml(businessName)}</div>
                            <div style="font-size:13px;font-weight:600;color:#6C768F;margin-top:4px;">${escapeHtml(brandSub)}</div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div style="display:inline-block;background:#F0F1FA;border:1px solid #D9DCF5;color:#4E54A6;font-family:Outfit,sans-serif;font-weight:800;font-size:14px;padding:6px 14px;border-radius:999px;margin-bottom:8px;">
                            ${escapeHtml(metaLabel)} ${escapeHtml(quoteNumber)}
                        </div>
                        <div style="font-size:13px;color:#5B6380;"><strong>Fecha:</strong> ${escapeHtml(quoteDate)}</div>
                        ${validUntil ? `<div style="font-size:12.5px;color:#5B6380;margin-top:3px;"><strong>Validez / Entrega:</strong> ${escapeHtml(validUntil)}</div>` : ''}
                    </div>
                </div>

                <div style="background:#F8F9FD;border:1px solid #E5E8F4;border-radius:14px;padding:18px 22px;margin-bottom:24px;display:flex;justify-content:space-between;gap:20px;">
                    <div style="flex:1;">
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6C768F;margin-bottom:4px;">Preparado para</div>
                        <div style="font-family:Outfit,sans-serif;font-size:19px;font-weight:700;color:#1E2438;">${escapeHtml(clientName)}</div>
                    </div>
                    ${clientPhone ? `
                        <div style="text-align:right;">
                            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6C768F;margin-bottom:4px;">Teléfono / Contacto</div>
                            <div style="font-size:15px;font-weight:600;color:#2B2D42;">${escapeHtml(clientPhone)}</div>
                        </div>
                    ` : ''}
                </div>

                <div style="margin-bottom:24px;">
                    <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#4E54A6;margin-bottom:10px;">
                        Descripción del Pedido
                    </div>
                    <div style="background:#ffffff;border:1.5px solid #E5E8F4;border-radius:14px;padding:18px 20px;font-size:15px;line-height:1.65;color:#1E2438;white-space:pre-wrap;word-break:break-word;">${escapeHtml(description)}</div>
                </div>

                ${breakdownHtml}

                <div style="background:linear-gradient(135deg,#F2F3FC,#FDF3EF);border:1.5px solid #D5D8F2;border-radius:16px;padding:22px 26px;margin-bottom:26px;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#5B6380;">Total del Presupuesto</div>
                        <div style="font-size:12px;color:#6C768F;margin-top:2px;">Monto total expresado en USD ($)</div>
                    </div>
                    <div style="font-family:Outfit,sans-serif;font-size:38px;font-weight:800;color:#4E54A6;line-height:1;">${escapeHtml(totalStr)}</div>
                </div>

                ${notes ? `
                    <div style="margin-bottom:26px;background:#FFFDF7;border:1px solid #F3E5C0;border-left:4px solid #E0A82E;border-radius:10px;padding:16px 20px;">
                        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#946400;margin-bottom:6px;">Notas y Condiciones</div>
                        <div style="font-size:13.5px;line-height:1.6;color:#42361B;white-space:pre-wrap;word-break:break-word;">${escapeHtml(notes)}</div>
                    </div>
                ` : ''}

                <div style="border-top:1px solid #E8EAF6;padding-top:16px;text-align:center;font-size:11.5px;color:#7B849C;">
                    Presupuesto generado con <strong style="color:#4E54A6;">${escapeHtml(businessName)}</strong> — Los precios pueden variar según disponibilidad de materiales.
                </div>
            </div>
        `;

        const slug = `Presupuesto-${sanitizeFileSlug(clientName)}-${sanitizeFileSlug(quoteNumber)}`;
        await renderMarkupToExport(markup, slug, format);
        showToast(`✅ Presupuesto descargado en ${format.toUpperCase()}`, 'success');
    } catch (err) {
        console.error(`Error exportando presupuesto (${format}):`, err);
        showToast(`❌ Error al generar ${format.toUpperCase()}: ${err.message || 'Intenta de nuevo'}`, 'error');
    } finally {
        if (activeBtn) {
            activeBtn.disabled = false;
            activeBtn.innerHTML = origHtml;
        }
    }
}

function viewOrderInvoice(id) {
    const order = getOrders().find(o => o.id === id);
    if (!order) return;

    currentQuoteContext = {
        id: null,
        mode: 'order',
        number: order.id.slice(-4).toUpperCase(),
        breakdown: null,
        recipeSnapshot: null
    };

    const toolbarTitle = document.querySelector('.invoice-toolbar-left h3');
    if (toolbarTitle) toolbarTitle.innerHTML = `<i class="ri-file-list-3-line"></i> Recibo de Pedido`;

    const brandSub = document.querySelector('.inv-brand-sub');
    if (brandSub) brandSub.textContent = 'Recibo de Venta / Pedido';

    const metaLabel = document.querySelector('.inv-meta-row:first-child .inv-meta-label');
    if (metaLabel) metaLabel.textContent = 'Pedido N°';

    document.getElementById('inv-number').textContent = order.id.slice(-4).toUpperCase();

    const dateVal = order.deliveryDate || order.createdAt || getTodayISO();
    let formattedDate = dateVal;
    try {
        formattedDate = new Date(dateVal + 'T00:00:00').toLocaleDateString('es-VE', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch (e) {
        console.error(e);
    }
    document.getElementById('inv-date').textContent = formattedDate;

    document.getElementById('inv-client-name').value = order.clientName || 'Sin cliente';

    let phoneVal = '';
    if (order.clientId) {
        const client = getClients().find(c => c.id === order.clientId);
        if (client) phoneVal = client.phone || '';
    }
    document.getElementById('inv-client-phone').value = phoneVal;
    const validInput = document.getElementById('inv-valid-until');
    if (validInput) validInput.value = order.deliveryDate ? `Entrega: ${order.deliveryDate}` : '';
    document.getElementById('inv-desc').value = order.description || '';
    document.getElementById('inv-total').textContent = formatCurrency(order.price);
    document.getElementById('inv-notes-input').value = order.notes || '';

    const breakdownToggle = document.getElementById('inv-include-breakdown');
    if (breakdownToggle) {
        breakdownToggle.checked = false;
        breakdownToggle.closest('.inv-breakdown-toggle')?.classList.add('hidden');
    }
    renderInvoiceBreakdownPreview();

    document.getElementById('btn-save-quote')?.classList.add('hidden');
    document.getElementById('btn-save-new-quote')?.classList.add('hidden');

    document.getElementById('invoice-overlay').classList.remove('hidden');
}

/* ═══════════════════════════════════════════════════════════
   MODULE 3: INVENTORY
   ═══════════════════════════════════════════════════════════ */
function getInventory() {
    return localInventory;
}

function saveInventory(data) {
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(data));
}

function refreshInventory() {
    const inventory = getInventory();
    const tbody = document.getElementById('inventory-tbody');
    const emptyState = document.getElementById('inv-empty');
    const table = document.getElementById('inventory-table');

    document.getElementById('inv-total-items').textContent = inventory.length;
    document.getElementById('inv-low-stock').textContent = inventory.filter(i => (parseFloat(i.stock) || 0) <= (parseFloat(i.minStock) || 0) && parseFloat(i.minStock) > 0).length;
    const categories = [...new Set(inventory.map(i => i.category).filter(Boolean))];
    document.getElementById('inv-categories').textContent = categories.length;

    if (inventory.length === 0) {
        table.style.display = 'none';
        emptyState.style.display = '';
        return;
    }
    table.style.display = '';
    emptyState.style.display = 'none';

    const searchTerm = (document.getElementById('inv-search').value || '').toLowerCase();
    const filtered = searchTerm ? inventory.filter(i => i.name.toLowerCase().includes(searchTerm)) : inventory;

    tbody.innerHTML = filtered.map(item => {
        const stock = parseFloat(item.stock) || 0;
        const minStock = parseFloat(item.minStock) || 0;
        const isLow = minStock > 0 && stock <= minStock;
        const safeId = escapeHtml(item.id);
        return `<tr>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td>${escapeHtml(item.category || '—')}</td>
            <td>${escapeHtml(item.presentation || '—')}</td>
            <td>${formatCurrency(item.price)}</td>
            <td>${escapeHtml(item.stock || '—')}</td>
            <td>${escapeHtml(item.minStock || '—')}</td>
            <td><span class="status-badge ${isLow ? 'status-low' : 'status-ok'}">${isLow ? '⚠ Bajo' : '✓ OK'}</span></td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button class="btn-card-load" onclick="editInventoryItem('${safeId}')"><i class="ri-edit-line"></i></button>
                    <button class="btn-card-del" onclick="deleteInventoryItem('${safeId}')"><i class="ri-delete-bin-6-line"></i></button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function initInventory() {
    document.getElementById('btn-add-inventory')?.addEventListener('click', () => openInventoryForm());
    document.getElementById('inv-search')?.addEventListener('input', debounce(refreshInventory, 180));
}

function openInventoryForm(item = null) {
    const title = item ? 'Editar Ingrediente' : 'Nuevo Ingrediente';
    document.getElementById('form-modal-title').innerHTML = `<i class="ri-store-3-line"></i> ${escapeHtml(title)}`;
    document.getElementById('form-modal-body').innerHTML = `
        <div class="form-group"><label>Nombre del Ingrediente *</label><input type="text" id="fm-inv-name" value="${escapeHtml(item?.name || '')}" placeholder="Ej: Harina de trigo"></div>
        <div class="form-row">
            <div class="form-group"><label>Categoría</label><input type="text" id="fm-inv-category" value="${escapeHtml(item?.category || '')}" placeholder="Ej: Secos, Lácteos..."></div>
            <div class="form-group"><label>Presentación</label><input type="text" id="fm-inv-presentation" value="${escapeHtml(item?.presentation || '')}" placeholder="Ej: 1kg, 500ml"></div>
        </div>
        <div class="form-row">
            <div class="form-group"><label>Precio ($)</label><input type="number" id="fm-inv-price" value="${escapeHtml(item?.price || '')}" step="0.01" min="0" placeholder="0.00"></div>
            <div class="form-group"><label>Stock Actual</label><input type="number" id="fm-inv-stock" value="${escapeHtml(item?.stock || '')}" step="0.01" min="0" placeholder="0"></div>
        </div>
        <div class="form-group"><label>Stock Mínimo (alerta)</label><input type="number" id="fm-inv-min-stock" value="${escapeHtml(item?.minStock || '')}" step="0.01" min="0" placeholder="0"></div>
    `;
    document.getElementById('form-modal-save').onclick = () => saveInventoryItem(item?.id);
    openFormModal();
}

function saveInventoryItem(editId = null) {
    const name = document.getElementById('fm-inv-name').value.trim();
    if (!name) { showToast('⚠️ Ingresa un nombre', 'warning'); return; }
    
    const itemId = editId || generateId();
    const newItem = {
        id: itemId, name,
        category: document.getElementById('fm-inv-category').value.trim(),
        presentation: document.getElementById('fm-inv-presentation').value.trim(),
        price: document.getElementById('fm-inv-price').value,
        stock: document.getElementById('fm-inv-stock').value,
        minStock: document.getElementById('fm-inv-min-stock').value,
    };
    
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("inventory").doc(itemId).set(newItem)
            .then(() => {
                closeFormModal();
                showToast('✅ Ingrediente guardado en la nube', 'success');
            })
            .catch(err => {
                console.error("Error al guardar ingrediente en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error en nube: ${reason}`, 'error');
                // Fallback: save locally
                fallbackLocalSave(INVENTORY_KEY, localInventory, newItem, 'Ingrediente');
                closeFormModal();
                refreshInventory();
                refreshDashboard();
            });
    } else {
        const inventory = getLocalInventory();
        if (editId) {
            const idx = inventory.findIndex(i => i.id === editId);
            if (idx >= 0) inventory[idx] = newItem;
        } else {
            inventory.push(newItem);
        }
        localStorage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
        localInventory = inventory;
        closeFormModal();
        refreshInventory();
        refreshDashboard();
        showToast(`✅ Ingrediente ${editId ? 'actualizado' : 'agregado'} localmente`, 'success');
    }
}

function editInventoryItem(id) {
    const item = getInventory().find(i => i.id === id);
    if (item) openInventoryForm(item);
}

function deleteInventoryItem(id) {
    if (!confirm('¿Eliminar este ingrediente?')) return;
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("inventory").doc(id).delete()
            .then(() => {
                showToast('🗑️ Ingrediente eliminado de la nube', 'success');
            })
            .catch(err => {
                console.error("Error al eliminar ingrediente en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error al eliminar: ${reason}`, 'error');
            });
    } else {
        const inventory = getLocalInventory().filter(i => i.id !== id);
        localStorage.setItem(INVENTORY_KEY, JSON.stringify(inventory));
        localInventory = inventory;
        refreshInventory();
        refreshDashboard();
        showToast('🗑️ Ingrediente eliminado localmente', 'success');
    }
}

/* ═══════════════════════════════════════════════════════════
   MODULE 4: RECIPES CATALOG
   ═══════════════════════════════════════════════════════════ */
function refreshRecipesCatalog() {
    const recipes = getSavedRecipes();
    const container = document.getElementById('recipes-catalog');
    const emptyState = document.getElementById('recipes-empty');
    const searchTerm = (document.getElementById('recipes-search')?.value || '').toLowerCase();
    const filtered = searchTerm ? recipes.filter(r => r.name.toLowerCase().includes(searchTerm)) : recipes;

    if (filtered.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = '';
        return;
    }
    emptyState.style.display = 'none';

    container.innerHTML = filtered.map(r => {
        const cost = calculateRecipeCost(r);
        const margin = parseFloat(r.margin) || 30;
        const price = cost + cost * (margin / 100);
        const ingredients = ['ponque', 'relleno', 'decoracion'].reduce((sum, sec) => sum + (r.sections[sec]?.length || 0), 0);
        const safeId = escapeHtml(r.id);

        return `<div class="recipe-catalog-card">
            <div class="recipe-catalog-header">
                <h3>${escapeHtml(r.name)}</h3>
                <span class="recipe-catalog-date"><i class="ri-calendar-line"></i> ${escapeHtml(r.date)}</span>
            </div>
            <div class="recipe-catalog-stats">
                <div class="recipe-stat"><span class="recipe-stat-label">Costo</span><span class="recipe-stat-value">${formatCurrency(cost)}</span></div>
                <div class="recipe-stat"><span class="recipe-stat-label">Precio</span><span class="recipe-stat-value">${formatCurrency(price)}</span></div>
                <div class="recipe-stat"><span class="recipe-stat-label">Ingred.</span><span class="recipe-stat-value">${ingredients}</span></div>
            </div>
            <div class="recipe-catalog-actions">
                <button class="btn btn-ghost" onclick="loadRecipeAndNavigate('${safeId}')"><i class="ri-calculator-line"></i> Abrir</button>
                <button class="btn-card-del" onclick="deleteRecipeFromCatalog('${safeId}')"><i class="ri-delete-bin-6-line"></i></button>
            </div>
        </div>`;
    }).join('');
}

function loadRecipeAndNavigate(id) {
    const recipe = getSavedRecipes().find(r => r.id === id);
    if (!recipe) return;
    navigateTo('calculator');
    loadRecipe(recipe);
}

function deleteRecipeFromCatalog(id) {
    deleteRecipe(id);
    refreshRecipesCatalog();
}

function initRecipesCatalog() {
    document.getElementById('recipes-search')?.addEventListener('input', debounce(refreshRecipesCatalog, 180));
    document.getElementById('btn-new-recipe-from-catalog')?.addEventListener('click', () => {
        navigateTo('calculator');
        newRecipe();
    });
}

/* ═══════════════════════════════════════════════════════════
   MODULE 5: CLIENTS
   ═══════════════════════════════════════════════════════════ */
function getClients() {
    return localClients;
}

function saveClients(data) {
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(data));
}

function refreshClients() {
    const clients = getClients();
    const container = document.getElementById('clients-grid');
    const emptyState = document.getElementById('clients-empty');
    const searchTerm = (document.getElementById('clients-search')?.value || '').toLowerCase();
    const filtered = searchTerm ? clients.filter(c => c.name.toLowerCase().includes(searchTerm) || (c.phone || '').includes(searchTerm)) : clients;

    if (filtered.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = '';
        return;
    }
    emptyState.style.display = 'none';

    const orders = getOrders();
    container.innerHTML = filtered.map(c => {
        const clientOrders = orders.filter(o => o.clientId === c.id);
        const initials = c.name.split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);
        const safeId = escapeHtml(c.id);
        return `<div class="client-card">
            <div class="client-avatar">${escapeHtml(initials)}</div>
            <h3>${escapeHtml(c.name)}</h3>
            <div class="client-info">
                ${c.phone ? `<div class="client-info-row"><i class="ri-phone-line"></i> ${escapeHtml(c.phone)}</div>` : ''}
                ${c.address ? `<div class="client-info-row"><i class="ri-map-pin-line"></i> ${escapeHtml(c.address)}</div>` : ''}
                ${c.email ? `<div class="client-info-row"><i class="ri-mail-line"></i> ${escapeHtml(c.email)}</div>` : ''}
                <div class="client-info-row"><i class="ri-shopping-bag-line"></i> ${clientOrders.length} pedido${clientOrders.length !== 1 ? 's' : ''}</div>
            </div>
            <div class="client-card-actions">
                <button class="btn-card-load" onclick="editClient('${safeId}')"><i class="ri-edit-line"></i> Editar</button>
                <button class="btn-card-del" onclick="deleteClient('${safeId}')"><i class="ri-delete-bin-6-line"></i></button>
            </div>
        </div>`;
    }).join('');
}

function initClients() {
    document.getElementById('btn-add-client')?.addEventListener('click', () => openClientForm());
    document.getElementById('clients-search')?.addEventListener('input', debounce(refreshClients, 180));
}

function openClientForm(client = null) {
    const title = client ? 'Editar Cliente' : 'Nuevo Cliente';
    document.getElementById('form-modal-title').innerHTML = `<i class="ri-contacts-line"></i> ${escapeHtml(title)}`;
    document.getElementById('form-modal-body').innerHTML = `
        <div class="form-group"><label>Nombre *</label><input type="text" id="fm-cl-name" value="${escapeHtml(client?.name || '')}" placeholder="Nombre completo"></div>
        <div class="form-row">
            <div class="form-group"><label>Teléfono</label><input type="text" id="fm-cl-phone" value="${escapeHtml(client?.phone || '')}" placeholder="Ej: 0412-1234567"></div>
            <div class="form-group"><label>Email</label><input type="email" id="fm-cl-email" value="${escapeHtml(client?.email || '')}" placeholder="correo@ejemplo.com"></div>
        </div>
        <div class="form-group"><label>Dirección</label><input type="text" id="fm-cl-address" value="${escapeHtml(client?.address || '')}" placeholder="Dirección de entrega"></div>
        <div class="form-group"><label>Notas</label><textarea id="fm-cl-notes" rows="2" placeholder="Preferencias, alergias, etc.">${escapeHtml(client?.notes || '')}</textarea></div>
    `;
    document.getElementById('form-modal-save').onclick = () => saveClient(client?.id);
    openFormModal();
}

function saveClient(editId = null) {
    const name = document.getElementById('fm-cl-name').value.trim();
    if (!name) { showToast('⚠️ Ingresa un nombre', 'warning'); return; }
    const clients = getClients();
    const clientId = editId || generateId();
    const newClient = {
        id: clientId, name,
        phone: document.getElementById('fm-cl-phone').value.trim(),
        email: document.getElementById('fm-cl-email').value.trim(),
        address: document.getElementById('fm-cl-address').value.trim(),
        notes: document.getElementById('fm-cl-notes').value.trim(),
        createdAt: editId ? (clients.find(c => c.id === editId)?.createdAt || getTodayISO()) : getTodayISO(),
    };
    
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("clients").doc(clientId).set(newClient)
            .then(() => {
                closeFormModal();
                showToast('✅ Cliente guardado en la nube', 'success');
            })
            .catch(err => {
                console.error("Error al guardar cliente en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error en nube: ${reason}`, 'error');
                // Fallback: save locally
                fallbackLocalSave(CLIENTS_KEY, localClients, newClient, 'Cliente');
                closeFormModal();
                refreshClients();
                refreshDashboard();
            });
    } else {
        const localClientsList = getLocalClients();
        if (editId) {
            const idx = localClientsList.findIndex(c => c.id === editId);
            if (idx >= 0) localClientsList[idx] = newClient;
        } else {
            localClientsList.push(newClient);
        }
        localStorage.setItem(CLIENTS_KEY, JSON.stringify(localClientsList));
        localClients = localClientsList;
        closeFormModal();
        refreshClients();
        refreshDashboard();
        showToast(`✅ Cliente ${editId ? 'actualizado' : 'agregado'} localmente`, 'success');
    }
}

function editClient(id) {
    const client = getClients().find(c => c.id === id);
    if (client) openClientForm(client);
}

function deleteClient(id) {
    if (!confirm('¿Eliminar este cliente?')) return;
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("clients").doc(id).delete()
            .then(() => {
                showToast('🗑️ Cliente eliminado de la nube', 'success');
            })
            .catch(err => {
                console.error("Error al eliminar cliente en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error al eliminar: ${reason}`, 'error');
            });
    } else {
        const localClientsList = getLocalClients().filter(c => c.id !== id);
        localStorage.setItem(CLIENTS_KEY, JSON.stringify(localClientsList));
        localClients = localClientsList;
        refreshClients();
        refreshDashboard();
        showToast('🗑️ Cliente eliminado localmente', 'success');
    }
}

/* ═══════════════════════════════════════════════════════════
   MODULE 6: ORDERS
   ═══════════════════════════════════════════════════════════ */
function getOrders() {
    return localOrders;
}

function saveOrders(data) {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(data));
}

const STATUS_LABELS = {
    pending: 'Pendiente', in_progress: 'En Proceso', ready: 'Listo', delivered: 'Entregado'
};

function getStatusLabel(status) { return STATUS_LABELS[status] || status; }

function getNextStatus(status) {
    const flow = ['pending', 'in_progress', 'ready', 'delivered'];
    const idx = flow.indexOf(status);
    return idx < flow.length - 1 ? flow[idx + 1] : null;
}

function refreshOrders() {
    const orders = getOrders();
    const container = document.getElementById('orders-list');
    const emptyState = document.getElementById('orders-empty');
    const calendarView = document.getElementById('orders-calendar-view');

    // Update stats counters
    const totalEl = document.getElementById('ord-total-count');
    if (totalEl) totalEl.textContent = orders.length;
    const pendingEl = document.getElementById('ord-pending-count');
    if (pendingEl) pendingEl.textContent = orders.filter(o => o.status === 'pending').length;
    const progressEl = document.getElementById('ord-progress-count');
    if (progressEl) progressEl.textContent = orders.filter(o => o.status === 'in_progress').length;
    const readyEl = document.getElementById('ord-ready-count');
    if (readyEl) readyEl.textContent = orders.filter(o => o.status === 'ready').length;
    const deliveredEl = document.getElementById('ord-delivered-count');
    if (deliveredEl) deliveredEl.textContent = orders.filter(o => o.status === 'delivered').length;

    if (orderViewMode === 'calendar') {
        if (container) container.classList.add('hidden');
        if (emptyState) emptyState.classList.add('hidden');
        if (calendarView) calendarView.classList.remove('hidden');
        renderCalendarView(orders);
        return;
    }

    if (container) container.classList.remove('hidden');
    if (calendarView) calendarView.classList.add('hidden');

    // Get active filter
    const activeFilter = document.querySelector('.filter-btn.active')?.dataset.filter || 'all';
    const filtered = activeFilter === 'all' ? orders : orders.filter(o => o.status === activeFilter);

    if (filtered.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    container.innerHTML = filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(o => {
        const nextStatus = getNextStatus(o.status);
        const nextLabel = nextStatus ? getStatusLabel(nextStatus) : null;
        const safeId = escapeHtml(o.id);
        return `<div class="order-card">
            <div class="order-main">
                <h3>${escapeHtml(o.description || 'Sin descripción')}</h3>
                <div class="order-meta">
                    <span><i class="ri-user-line"></i> ${escapeHtml(o.clientName || 'Sin cliente')}</span>
                    <span><i class="ri-calendar-line"></i> ${escapeHtml(o.deliveryDate || '—')}</span>
                    <span class="status-badge status-${escapeHtml(o.status)}">${escapeHtml(getStatusLabel(o.status))}</span>
                </div>
            </div>
            <div class="order-price">${formatCurrency(o.price)}</div>
            <div class="order-actions">
                ${nextLabel ? `<button class="btn btn-primary" onclick="advanceOrderStatus('${safeId}')"><i class="ri-arrow-right-line"></i> ${escapeHtml(nextLabel)}</button>` : ''}
                ${o.recipeId ? `<button class="btn btn-ghost" onclick="viewProductionSheet('${safeId}')" title="Ficha de Producción"><i class="ri-survey-line"></i></button>` : ''}
                <button class="btn btn-ghost" onclick="viewOrderInvoice('${safeId}')" title="Ver Recibo"><i class="ri-file-list-3-line"></i></button>
                <button class="btn btn-ghost" onclick="editOrder('${safeId}')"><i class="ri-edit-line"></i></button>
                <button class="btn-card-del" onclick="deleteOrder('${safeId}')"><i class="ri-delete-bin-6-line"></i></button>
            </div>
        </div>`;
    }).join('');
}

function initOrders() {
    document.getElementById('btn-add-order')?.addEventListener('click', () => openOrderForm());
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            refreshOrders();
        });
    });

    // View toggler (List / Calendar)
    const toggleButtons = document.querySelectorAll('#order-view-toggle .toggle-btn');
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            toggleButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            orderViewMode = btn.dataset.viewMode;
            
            const filtersEl = document.getElementById('order-list-filters');
            if (orderViewMode === 'calendar') {
                if (filtersEl) filtersEl.classList.add('hidden');
            } else {
                if (filtersEl) filtersEl.classList.remove('hidden');
            }

            refreshOrders();
        });
    });

    // Calendar month navigation
    document.getElementById('btn-cal-prev')?.addEventListener('click', () => {
        calCurrentMonth--;
        if (calCurrentMonth < 0) {
            calCurrentMonth = 11;
            calCurrentYear--;
        }
        refreshOrders();
    });

    document.getElementById('btn-cal-next')?.addEventListener('click', () => {
        calCurrentMonth++;
        if (calCurrentMonth > 11) {
            calCurrentMonth = 0;
            calCurrentYear++;
        }
        refreshOrders();
    });

    // Close production sheet modal
    document.getElementById('btn-close-prod-modal')?.addEventListener('click', () => {
        document.getElementById('prod-modal-overlay')?.classList.add('hidden');
    });
    document.getElementById('btn-close-prod-modal-btn')?.addEventListener('click', () => {
        document.getElementById('prod-modal-overlay')?.classList.add('hidden');
    });
    document.getElementById('prod-modal-overlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
            document.getElementById('prod-modal-overlay')?.classList.add('hidden');
        }
    });
}

function openOrderForm(order = null) {
    const title = order ? 'Editar Pedido' : 'Nuevo Pedido';
    const clients = getClients();
    const clientOptions = clients.map(c => `<option value="${escapeHtml(c.id)}" ${order?.clientId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');

    const recipes = getSavedRecipes();
    const recipeOptions = recipes.map(r => `<option value="${escapeHtml(r.id)}" ${order?.recipeId === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('');

    document.getElementById('form-modal-title').innerHTML = `<i class="ri-shopping-bag-3-line"></i> ${escapeHtml(title)}`;
    document.getElementById('form-modal-body').innerHTML = `
        <div class="form-group"><label>Vincular a Receta (Opcional)</label>
            <select id="fm-ord-recipe"><option value="">— Sin receta vinculada —</option>${recipeOptions}</select>
        </div>
        <div class="form-group"><label>Cliente</label>
            <select id="fm-ord-client"><option value="">— Seleccionar cliente —</option>${clientOptions}<option value="__new">+ Escribir nombre</option></select>
        </div>
        <div class="form-group hidden" id="fm-ord-client-name-wrap"><label>Nombre del Cliente</label><input type="text" id="fm-ord-client-name" value="${escapeHtml(order?.clientName || '')}" placeholder="Nombre"></div>
        <div class="form-group"><label>Descripción del Pedido *</label><input type="text" id="fm-ord-desc" value="${escapeHtml(order?.description || '')}" placeholder="Ej: Torta de chocolate 3 pisos"></div>
        <div class="form-row">
            <div class="form-group"><label>Precio de Venta ($)</label><input type="number" id="fm-ord-price" value="${escapeHtml(order?.price || '')}" step="0.01" min="0" placeholder="0.00"></div>
            <div class="form-group"><label>Costo de Producción ($)</label><input type="number" id="fm-ord-cost" value="${escapeHtml(order?.cost || '')}" step="0.01" min="0" placeholder="0.00"></div>
        </div>
        <div class="form-row">
            <div class="form-group"><label>Fecha de Entrega</label><input type="date" id="fm-ord-date" value="${escapeHtml(order?.deliveryDate || '')}"></div>
            <div class="form-group"><label>Estado</label>
                <select id="fm-ord-status">
                    <option value="pending" ${order?.status === 'pending' ? 'selected' : ''}>Pendiente</option>
                    <option value="in_progress" ${order?.status === 'in_progress' ? 'selected' : ''}>En Proceso</option>
                    <option value="ready" ${order?.status === 'ready' ? 'selected' : ''}>Listo</option>
                    <option value="delivered" ${order?.status === 'delivered' ? 'selected' : ''}>Entregado</option>
                </select>
            </div>
        </div>
        <div class="form-group"><label>Notas</label><textarea id="fm-ord-notes" rows="2" placeholder="Notas adicionales...">${escapeHtml(order?.notes || '')}</textarea></div>
    `;

    const clientSelect = document.getElementById('fm-ord-client');
    const clientNameWrap = document.getElementById('fm-ord-client-name-wrap');
    clientSelect.addEventListener('change', () => {
        if (clientSelect.value === '__new') clientNameWrap.classList.remove('hidden');
        else clientNameWrap.classList.add('hidden');
    });
    if (order && !order.clientId) {
        clientSelect.value = '__new';
        clientNameWrap.classList.remove('hidden');
    }

    const recipeSelect = document.getElementById('fm-ord-recipe');
    recipeSelect.addEventListener('change', () => {
        const recipeId = recipeSelect.value;
        if (!recipeId) return;
        const recipe = recipes.find(r => r.id === recipeId);
        if (recipe) {
            const descInput = document.getElementById('fm-ord-desc');
            const costInput = document.getElementById('fm-ord-cost');
            const priceInput = document.getElementById('fm-ord-price');
            
            if (descInput) descInput.value = recipe.name;
            
            const cost = calculateRecipeCost(recipe);
            const margin = parseFloat(recipe.margin) || 30;
            const price = cost + cost * (margin / 100);
            
            if (costInput) costInput.value = cost.toFixed(2);
            if (priceInput) priceInput.value = price.toFixed(2);
            
            showToast('⚡ Detalles de la receta precargados', 'success');
        }
    });

    document.getElementById('form-modal-save').onclick = () => saveOrder(order?.id);
    openFormModal();
}

function saveOrder(editId = null) {
    const desc = document.getElementById('fm-ord-desc').value.trim();
    if (!desc) { showToast('⚠️ Ingresa una descripción', 'warning'); return; }
    const orders = getOrders();
    const clientSelect = document.getElementById('fm-ord-client');
    let clientId = clientSelect.value;
    let clientName = '';
    if (clientId === '__new' || clientId === '') {
        clientName = document.getElementById('fm-ord-client-name')?.value.trim() || '';
        clientId = '';
    } else {
        const client = getClients().find(c => c.id === clientId);
        clientName = client ? client.name : '';
    }

    const recipeId = document.getElementById('fm-ord-recipe').value;
    let deducted = editId ? (orders.find(o => o.id === editId)?.deducted || false) : false;

    const orderId = editId || generateId();
    const newOrder = {
        id: orderId,
        clientId, clientName, description: desc,
        price: document.getElementById('fm-ord-price').value,
        cost: document.getElementById('fm-ord-cost').value,
        deliveryDate: document.getElementById('fm-ord-date').value,
        status: document.getElementById('fm-ord-status').value,
        notes: document.getElementById('fm-ord-notes').value.trim(),
        recipeId,
        deducted,
        createdAt: editId ? (orders.find(o => o.id === editId)?.createdAt || getTodayISO()) : getTodayISO(),
    };

    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("orders").doc(orderId).set(newOrder)
            .then(() => {
                closeFormModal();
                showToast(`✅ Pedido ${editId ? 'actualizado' : 'creado'} en la nube`, 'success');
                
                // Auto deduct ingredients if status is in_progress/ready/delivered and not yet deducted
                if (newOrder.recipeId && !newOrder.deducted && (newOrder.status === 'in_progress' || newOrder.status === 'ready' || newOrder.status === 'delivered')) {
                    deductOrderIngredients(newOrder.id, true);
                }
            })
            .catch(err => {
                console.error("Error al guardar pedido en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error en nube: ${reason}`, 'error');
                // Fallback: save locally
                fallbackLocalSave(ORDERS_KEY, localOrders, newOrder, 'Pedido');
                closeFormModal();
                refreshOrders();
                refreshDashboard();
            });
    } else {
        const localOrdersList = getLocalOrders();
        if (editId) {
            const idx = localOrdersList.findIndex(o => o.id === editId);
            if (idx >= 0) localOrdersList[idx] = newOrder;
        } else {
            localOrdersList.push(newOrder);
        }
        localStorage.setItem(ORDERS_KEY, JSON.stringify(localOrdersList));
        localOrders = localOrdersList;
        
        // Auto deduct ingredients if status is in_progress/ready/delivered and not yet deducted
        if (newOrder.recipeId && !newOrder.deducted && (newOrder.status === 'in_progress' || newOrder.status === 'ready' || newOrder.status === 'delivered')) {
            const success = deductOrderIngredients(newOrder.id, true);
            if (success) {
                const updatedOrders = getLocalOrders();
                const storedOrder = updatedOrders.find(o => o.id === newOrder.id);
                if (storedOrder) {
                    storedOrder.deducted = true;
                    localStorage.setItem(ORDERS_KEY, JSON.stringify(updatedOrders));
                    localOrders = updatedOrders;
                }
            }
        }

        closeFormModal();
        refreshOrders();
        refreshDashboard();
        showToast(`✅ Pedido ${editId ? 'actualizado' : 'creado'} localmente`, 'success');
    }
}

function advanceOrderStatus(id) {
    const orders = getOrders();
    const order = orders.find(o => o.id === id);
    if (!order) return;
    const next = getNextStatus(order.status);
    if (next) {
        order.status = next;
        
        // Auto-deduct if moving to in_progress, ready, or delivered
        if (order.recipeId && !order.deducted && (next === 'in_progress' || next === 'ready' || next === 'delivered')) {
            const success = deductOrderIngredients(order.id, true);
            if (success) {
                order.deducted = true;
            }
        }

        if (useFirebase) {
            if (!ensureFirebaseAuth()) return;
            db.collection("orders").doc(order.id).set(order)
                .then(() => {
                    showToast(`✅ Pedido marcado como: ${getStatusLabel(next)}`, 'success');
                })
                .catch(err => {
                    console.error("Error al avanzar estado de pedido en Firebase:", err);
                    const reason = getFirebaseErrorMsg(err);
                    showToast(`❌ Error al actualizar: ${reason}`, 'error');
                });
        } else {
            const localOrdersList = getLocalOrders();
            const idx = localOrdersList.findIndex(o => o.id === order.id);
            if (idx >= 0) localOrdersList[idx] = order;
            localStorage.setItem(ORDERS_KEY, JSON.stringify(localOrdersList));
            localOrders = localOrdersList;
            refreshOrders();
            refreshDashboard();
            showToast(`✅ Pedido marcado como: ${getStatusLabel(next)}`, 'success');
        }
    }
}

function deductOrderIngredients(orderId, quiet = false) {
    const orders = getOrders();
    const order = orders.find(o => o.id === orderId);
    if (!order || !order.recipeId) return false;
    
    if (order.deducted) {
        if (!quiet) showToast('⚠️ Los ingredientes ya fueron descontados previamente', 'warning');
        return false;
    }

    const recipes = getSavedRecipes();
    const recipe = recipes.find(r => r.id === order.recipeId);
    if (!recipe) {
        if (!quiet) showToast('⚠️ Receta vinculada no encontrada', 'error');
        return false;
    }

    const inventory = getInventory();
    let shortageCount = 0;
    
    const updates = [];
    
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        (recipe.sections[sec] || []).forEach(item => {
            if (item.type !== 'fixed') {
                const name = item.name.toLowerCase().trim();
                const qtyNeeded = parseFloat(item.qty) || 0;
                
                const invItem = inventory.find(i => i.name.toLowerCase().trim() === name);
                if (invItem) {
                    const currentStock = parseFloat(invItem.stock) || 0;
                    if (currentStock < qtyNeeded) {
                        shortageCount++;
                    }
                    invItem.stock = Math.max(-9999, currentStock - qtyNeeded).toFixed(2);
                    updates.push(invItem);
                }
            }
        });
    });

    if (useFirebase) {
        const batch = db.batch();
        updates.forEach(item => {
            const docRef = db.collection("inventory").doc(item.id);
            batch.set(docRef, item);
        });
        
        order.deducted = true;
        const orderRef = db.collection("orders").doc(order.id);
        batch.set(orderRef, order);
        
        batch.commit()
            .then(() => {
                if (!quiet) {
                    if (shortageCount > 0) {
                        showToast(`⚠️ Stock descontado (hubo ${shortageCount} faltantes)`, 'warning');
                    } else {
                        showToast('✅ Ingredientes descontados del Inventario exitosamente', 'success');
                    }
                }
            })
            .catch(err => {
                console.error("Error al descontar ingredientes en Firebase:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error al descontar: ${reason}`, "error");
            });
    } else {
        saveInventory(inventory);
        localInventory = inventory;
        
        order.deducted = true;
        saveOrders(orders);
        localOrders = orders;

        refreshInventory();
        refreshDashboard();
        
        if (!quiet) {
            if (shortageCount > 0) {
                showToast(`⚠️ Stock descontado (hubo ${shortageCount} faltantes)`, 'warning');
            } else {
                showToast('✅ Ingredientes descontados del Inventario exitosamente', 'success');
            }
        }
    }
    return true;
}

function viewProductionSheet(id) {
    const order = getOrders().find(o => o.id === id);
    if (!order) return;

    const recipes = getSavedRecipes();
    const recipe = recipes.find(r => r.id === order.recipeId);
    if (!recipe) {
        showToast('⚠️ Este pedido no está vinculado a ninguna receta', 'warning');
        return;
    }

    document.getElementById('prod-recipe-title').textContent = recipe.name;
    document.getElementById('prod-client-name').textContent = order.clientName || 'Sin cliente';
    document.getElementById('prod-delivery-date').textContent = order.deliveryDate || 'Sin fecha';

    const badgeContainer = document.getElementById('prod-deduction-badge');
    badgeContainer.innerHTML = order.deducted 
        ? `<span class="status-badge status-ok"><i class="ri-checkbox-circle-line"></i> Ingredientes Descontados</span>`
        : `<span class="status-badge status-low"><i class="ri-alert-line"></i> Pendiente de Descontar</span>`;

    const deductBtn = document.getElementById('btn-deduct-inventory-action');
    if (order.deducted) {
        deductBtn.disabled = true;
        deductBtn.innerHTML = `<i class="ri-checkbox-circle-line"></i> Ya Descontado`;
        deductBtn.onclick = null;
    } else {
        deductBtn.disabled = false;
        deductBtn.innerHTML = `<i class="ri-subtract-line"></i> Descontar del Inventario`;
        deductBtn.onclick = () => {
            if (confirm('¿Descontar del inventario todos los ingredientes requeridos para este pedido?')) {
                const success = deductOrderIngredients(order.id, false);
                if (success) {
                    viewProductionSheet(order.id);
                }
            }
        };
    }

    const tbody = document.getElementById('prod-ingredients-tbody');
    tbody.innerHTML = '';

    const inventory = getInventory();
    let rowsHtml = '';

    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        const items = recipe.sections[sec] || [];
        if (items.length === 0) return;

        const secLabel = sec === 'ponque' ? 'Ponqué' : (sec === 'relleno' ? 'Relleno' : 'Decoración');
        rowsHtml += `<tr style="background: rgba(105, 111, 199, 0.05); font-weight: 700;">
            <td colspan="4" style="padding: 6px 12px; color: var(--primary-dark); font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em;">${secLabel}</td>
        </tr>`;

        items.forEach(item => {
            if (item.type === 'fixed') {
                rowsHtml += `<tr>
                    <td style="padding-left: 20px;"><strong>${escapeHtml(item.name)}</strong> (Costo Fijo)</td>
                    <td style="text-align: right;">—</td>
                    <td style="text-align: right;">—</td>
                    <td style="text-align: center;"><span class="status-badge status-ok">N/A</span></td>
                </tr>`;
            } else {
                const name = item.name.toLowerCase().trim();
                const qtyNeeded = parseFloat(item.qty) || 0;
                
                const invItem = inventory.find(i => i.name.toLowerCase().trim() === name);
                const currentStock = invItem ? (parseFloat(invItem.stock) || 0) : 0;
                const hasEnough = invItem && currentStock >= qtyNeeded;

                rowsHtml += `<tr>
                    <td style="padding-left: 20px;"><strong>${escapeHtml(item.name)}</strong></td>
                    <td style="text-align: right; font-weight: 600;">${qtyNeeded} ${escapeHtml(invItem?.presentation || 'gr/u')}</td>
                    <td style="text-align: right;">${invItem ? `${currentStock} ${escapeHtml(invItem.presentation || '')}` : '<span style="color: var(--danger);">No registrado</span>'}</td>
                    <td style="text-align: center;">
                        <span class="status-badge ${hasEnough ? 'status-ok' : 'status-low'}">
                            ${hasEnough ? '✓ Suficiente' : (invItem ? '⚠ Falta Stock' : '✗ Sin Registro')}
                        </span>
                    </td>
                </tr>`;
            }
        });
    });

    if (rowsHtml === '') {
        rowsHtml = `<tr><td colspan="4" style="text-align:center; padding: 20px; color:var(--text-muted);">Esta receta no tiene ingredientes configurados.</td></tr>`;
    }

    tbody.innerHTML = rowsHtml;
    document.getElementById('prod-modal-overlay').classList.remove('hidden');
}

const MONTH_NAMES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function renderCalendarView(orders) {
    const monthYearEl = document.getElementById('cal-month-year');
    if (monthYearEl) {
        monthYearEl.textContent = `${MONTH_NAMES[calCurrentMonth]} ${calCurrentYear}`;
    }

    const gridDays = document.getElementById('calendar-grid-days');
    if (!gridDays) return;
    gridDays.innerHTML = '';

    const firstDayIndex = new Date(calCurrentYear, calCurrentMonth, 1).getDay();
    const totalDays = new Date(calCurrentYear, calCurrentMonth + 1, 0).getDate();

    const today = new Date();
    const isThisMonth = today.getMonth() === calCurrentMonth && today.getFullYear() === calCurrentYear;
    const todayDate = today.getDate();

    for (let i = 0; i < firstDayIndex; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'cal-day empty';
        gridDays.appendChild(emptyCell);
    }

    for (let day = 1; day <= totalDays; day++) {
        const cell = document.createElement('div');
        cell.className = 'cal-day';
        if (isThisMonth && day === todayDate) {
            cell.classList.add('today');
        }

        const pad = (n) => String(n).padStart(2, '0');
        const dateStr = `${calCurrentYear}-${pad(calCurrentMonth + 1)}-${pad(day)}`;

        const dayOrders = orders.filter(o => o.deliveryDate === dateStr);

        cell.innerHTML = `
            <span class="cal-day-num">${day}</span>
            <div class="cal-day-events"></div>
        `;

        const eventsContainer = cell.querySelector('.cal-day-events');
        
        dayOrders.forEach(o => {
            const badge = document.createElement('span');
            badge.className = `cal-event-badge status-${o.status}`;
            badge.title = `${o.clientName || 'Sin cliente'}: ${o.description}`;
            badge.textContent = `${o.clientName ? o.clientName.split(' ')[0] : 'Pedido'}: ${o.description}`;
            badge.onclick = (e) => {
                e.stopPropagation();
                viewOrderInvoice(o.id);
            };
            eventsContainer.appendChild(badge);
        });

        cell.onclick = () => {
            openOrderForm({ deliveryDate: dateStr, status: 'pending' });
        };

        gridDays.appendChild(cell);
    }
}

function editOrder(id) {
    const order = getOrders().find(o => o.id === id);
    if (order) openOrderForm(order);
}

function deleteOrder(id) {
    if (!confirm('¿Eliminar este pedido?')) return;
    if (useFirebase) {
        if (!ensureFirebaseAuth()) return;
        db.collection("orders").doc(id).delete()
            .then(() => {
                showToast('🗑️ Pedido eliminado de la nube', 'success');
            })
            .catch(err => {
                console.error("Error al eliminar pedido en Firestore:", err);
                const reason = getFirebaseErrorMsg(err);
                showToast(`❌ Error al eliminar: ${reason}`, 'error');
            });
    } else {
        const localOrdersList = getLocalOrders().filter(o => o.id !== id);
        localStorage.setItem(ORDERS_KEY, JSON.stringify(localOrdersList));
        localOrders = localOrdersList;
        refreshOrders();
        refreshDashboard();
        showToast('🗑️ Pedido eliminado localmente', 'success');
    }
}

/* ═══════════════════════════════════════════════════════════
   MODULE 7: FINANCES
   ═══════════════════════════════════════════════════════════ */
function refreshFinances() {
    const orders = getOrders();
    const period = document.getElementById('finance-period')?.value || 'month';
    const now = new Date();

    let filtered = orders.filter(o => o.status === 'delivered');
    if (period === 'month') {
        filtered = filtered.filter(o => {
            const d = new Date(o.deliveryDate || o.createdAt);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
    }

    const totalIncome = filtered.reduce((sum, o) => sum + (parseFloat(o.price) || 0), 0);
    const totalCosts = filtered.reduce((sum, o) => sum + (parseFloat(o.cost) || 0), 0);
    const totalProfit = totalIncome - totalCosts;
    const avgMargin = totalCosts > 0 ? ((totalProfit / totalCosts) * 100) : 0;

    document.getElementById('fin-income').textContent = formatCurrency(totalIncome);
    document.getElementById('fin-costs').textContent = formatCurrency(totalCosts);
    document.getElementById('fin-profit').textContent = formatCurrency(totalProfit);
    document.getElementById('fin-avg-margin').textContent = `${avgMargin.toFixed(0)}%`;

    // History table
    const tbody = document.getElementById('fin-history-tbody');
    const emptyState = document.getElementById('fin-empty');
    const table = document.getElementById('fin-history-table');

    if (filtered.length === 0) {
        table.style.display = 'none';
        emptyState.style.display = '';
    } else {
        table.style.display = '';
        emptyState.style.display = 'none';
        tbody.innerHTML = filtered.sort((a, b) => new Date(b.deliveryDate || b.createdAt) - new Date(a.deliveryDate || a.createdAt)).map(o => {
            const price = parseFloat(o.price) || 0;
            const cost = parseFloat(o.cost) || 0;
            const profit = price - cost;
            return `<tr>
                <td>${escapeHtml(o.deliveryDate || o.createdAt || '—')}</td>
                <td>${escapeHtml(o.clientName || '—')}</td>
                <td>${escapeHtml(o.description || '—')}</td>
                <td>${formatCurrency(cost)}</td>
                <td>${formatCurrency(price)}</td>
                <td style="color: ${profit >= 0 ? 'var(--success)' : 'var(--danger)'}; font-weight: 700;">${formatCurrency(profit)}</td>
            </tr>`;
        }).join('');
    }
}

function initFinances() {
    document.getElementById('finance-period')?.addEventListener('change', refreshFinances);
}

/* ═══════════════════════════════════════════════════════════
   FORM MODAL HELPERS
   ═══════════════════════════════════════════════════════════ */
function openFormModal() {
    document.getElementById('form-modal-overlay').classList.remove('hidden');
}

function closeFormModal() {
    document.getElementById('form-modal-overlay').classList.add('hidden');
}

function initFormModal() {
    document.getElementById('btn-close-form-modal').addEventListener('click', closeFormModal);
    document.getElementById('form-modal-cancel').addEventListener('click', closeFormModal);
    document.getElementById('form-modal-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeFormModal();
    });
}

/* ═══════════════════════════════════════════════════════════
   MODULE 8: INGREDIENT LISTS BY PERSON
   ═══════════════════════════════════════════════════════════ */
let currentIngredientListFilter = 'all';

function getIngredientLists() {
    return localIngredientLists;
}

function persistIngredientListsLocal(nextList) {
    localStorage.setItem(INGREDIENT_LISTS_KEY, JSON.stringify(nextList));
    localIngredientLists = nextList;
}

function initIngredientLists() {
    document.getElementById('btn-new-inglist')?.addEventListener('click', () => openIngredientListModal(null));
    document.getElementById('btn-close-inglist-modal')?.addEventListener('click', closeIngredientListModal);
    document.getElementById('btn-cancel-inglist')?.addEventListener('click', closeIngredientListModal);
    document.getElementById('inglist-modal-overlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeIngredientListModal();
    });

    document.getElementById('btn-il-add-item')?.addEventListener('click', () => addIngredientListItemRow());
    document.getElementById('btn-il-import-recipe')?.addEventListener('click', importRecipeToIngredientList);
    document.getElementById('btn-il-import-calc')?.addEventListener('click', importCalculatorToIngredientList);
    document.getElementById('btn-save-inglist')?.addEventListener('click', saveIngredientListFromModal);

    document.getElementById('il-person-name')?.addEventListener('input', () => {
        const personInput = document.getElementById('il-person-name');
        const contactInput = document.getElementById('il-person-contact');
        if (!personInput || !contactInput || contactInput.value.trim()) return;
        const typed = personInput.value.trim().toLowerCase();
        const match = getClients().find(c => (c.name || '').toLowerCase() === typed);
        if (match && match.phone) contactInput.value = match.phone;
    });

    document.getElementById('inglists-search')?.addEventListener('input', debounce(refreshIngredientLists, 160));
    document.querySelectorAll('#inglists-filters .filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#inglists-filters .filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentIngredientListFilter = btn.dataset.ilFilter || 'all';
            refreshIngredientLists();
        });
    });
}

function populateImportRecipeSelect() {
    const sel = document.getElementById('il-import-recipe-select');
    if (!sel) return;
    const recipes = getSavedRecipes();
    sel.innerHTML = `<option value="">— Elegir receta guardada —</option>` +
        recipes.map(r => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`).join('');
}

function addIngredientListItemRow(item = {}) {
    const container = document.getElementById('il-items-container');
    if (!container) return;
    const row = document.createElement('div');
    row.className = 'il-edit-row';
    const unitOptions = ['g', 'kg', 'ml', 'L', 'unid', 'tazas', 'cdas', 'paq', 'caja'];
    const selectedUnit = item.unit || 'g';

    row.innerHTML = `
        <input type="text" class="il-row-name" placeholder="Ingrediente (ej. Harina de trigo)" value="${escapeHtml(item.name || '')}">
        <input type="text" class="il-row-qty" inputmode="decimal" placeholder="Cant." value="${escapeHtml(item.qty || '')}">
        <select class="il-row-unit">
            ${unitOptions.map(u => `<option value="${u}" ${u === selectedUnit ? 'selected' : ''}>${u}</option>`).join('')}
        </select>
        <input type="text" class="il-row-note" placeholder="Nota / Marca (opc.)" value="${escapeHtml(item.note || '')}">
        <button type="button" class="btn-del il-row-del" title="Quitar ingrediente"><i class="ri-close-line"></i></button>
    `;
    row.dataset.checked = item.checked ? 'true' : 'false';
    row.querySelector('.il-row-del').addEventListener('click', () => row.remove());
    container.appendChild(row);
}

function openIngredientListModal(listId = null) {
    refreshClientsDatalist();
    populateImportRecipeSelect();

    const existing = listId ? getIngredientLists().find(l => l.id === listId) : null;
    document.getElementById('il-edit-id').value = existing ? existing.id : '';
    document.getElementById('inglist-modal-title').innerHTML = existing
        ? '<i class="ri-edit-line"></i> Editar Lista de Ingredientes'
        : '<i class="ri-file-list-2-line"></i> Nueva Lista de Ingredientes';
    document.getElementById('il-person-name').value = existing?.personName || '';
    document.getElementById('il-person-contact').value = existing?.personContact || '';
    document.getElementById('il-title').value = existing?.title || '';
    document.getElementById('il-date').value = existing?.targetDate || getTodayISO();
    document.getElementById('il-notes').value = existing?.notes || '';

    const container = document.getElementById('il-items-container');
    container.innerHTML = '';
    if (existing && Array.isArray(existing.items) && existing.items.length > 0) {
        existing.items.forEach(item => addIngredientListItemRow(item));
    } else {
        addIngredientListItemRow();
    }

    document.getElementById('inglist-modal-overlay')?.classList.remove('hidden');
}

function closeIngredientListModal() {
    document.getElementById('inglist-modal-overlay')?.classList.add('hidden');
}

function importItemsArrayIntoModal(items, sourceLabel) {
    const container = document.getElementById('il-items-container');
    if (!container) return;
    // Remove single blank starter row if empty
    const existingRows = Array.from(container.querySelectorAll('.il-edit-row'));
    if (existingRows.length === 1 && !existingRows[0].querySelector('.il-row-name')?.value.trim()) {
        existingRows[0].remove();
    }
    let added = 0;
    items.forEach(it => {
        if (!it.name || !it.name.trim()) return;
        addIngredientListItemRow(it);
        added++;
    });
    if (added > 0) {
        showToast(`✅ ${added} ingrediente(s) importados desde ${sourceLabel}`, 'success');
    } else {
        showToast(`⚠️ No se encontraron ingredientes en ${sourceLabel}`, 'warning');
    }
}

function importRecipeToIngredientList() {
    const sel = document.getElementById('il-import-recipe-select');
    const recipeId = sel?.value;
    if (!recipeId) { showToast('⚠️ Selecciona una receta primero', 'warning'); return; }
    const recipe = getSavedRecipes().find(r => r.id === recipeId);
    if (!recipe) return;

    const titleEl = document.getElementById('il-title');
    if (titleEl && !titleEl.value.trim()) {
        titleEl.value = `Ingredientes: ${recipe.name}`;
    }

    const items = [];
    const secLabels = { ponque: 'Ponqué', relleno: 'Relleno', decoracion: 'Decoración' };
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        if (recipe.toggles && recipe.toggles[sec] === false) return;
        (recipe.sections?.[sec] || []).forEach(ing => {
            if (!ing.name) return;
            const isFixed = ing.type === 'fixed';
            items.push({
                name: ing.name,
                qty: isFixed ? '1' : (ing.qty || ''),
                unit: isFixed ? 'unid' : 'g',
                note: secLabels[sec],
                checked: false
            });
        });
    });
    importItemsArrayIntoModal(items, `"${recipe.name}"`);
}

function importCalculatorToIngredientList() {
    const snap = captureCurrentCalculatorSnapshot();
    const titleEl = document.getElementById('il-title');
    if (titleEl && !titleEl.value.trim() && snap.name) {
        titleEl.value = `Ingredientes: ${snap.name}`;
    }
    const items = [];
    const secLabels = { ponque: 'Ponqué', relleno: 'Relleno', decoracion: 'Decoración' };
    ['ponque', 'relleno', 'decoracion'].forEach(sec => {
        if (snap.toggles && snap.toggles[sec] === false) return;
        (snap.sections?.[sec] || []).forEach(ing => {
            if (!ing.name) return;
            const isFixed = ing.type === 'fixed';
            items.push({
                name: ing.name,
                qty: isFixed ? '1' : (ing.qty || ''),
                unit: isFixed ? 'unid' : 'g',
                note: secLabels[sec],
                checked: false
            });
        });
    });
    importItemsArrayIntoModal(items, 'la Calculadora');
}

function saveIngredientListFromModal() {
    const personName = (document.getElementById('il-person-name')?.value || '').trim();
    if (!personName) {
        showToast('⚠️ Indica para qué persona es la lista', 'warning');
        document.getElementById('il-person-name')?.focus();
        return;
    }

    const items = [];
    document.querySelectorAll('#il-items-container .il-edit-row').forEach(row => {
        const name = (row.querySelector('.il-row-name')?.value || '').trim();
        if (!name) return;
        items.push({
            id: generateId(),
            name,
            qty: (row.querySelector('.il-row-qty')?.value || '').trim(),
            unit: row.querySelector('.il-row-unit')?.value || 'g',
            note: (row.querySelector('.il-row-note')?.value || '').trim(),
            checked: row.dataset.checked === 'true'
        });
    });

    if (items.length === 0) {
        showToast('⚠️ Agrega al menos un ingrediente a la lista', 'warning');
        return;
    }

    const editId = document.getElementById('il-edit-id')?.value || '';
    const listId = editId || generateId();
    const existing = editId ? getIngredientLists().find(l => l.id === editId) : null;

    const listObj = {
        id: listId,
        personName,
        personContact: (document.getElementById('il-person-contact')?.value || '').trim(),
        title: (document.getElementById('il-title')?.value || '').trim() || `Lista para ${personName}`,
        targetDate: (document.getElementById('il-date')?.value || '').trim(),
        notes: (document.getElementById('il-notes')?.value || '').trim(),
        items,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    const saveLocalAndRefresh = () => {
        const list = getLocalIngredientLists();
        const idx = list.findIndex(l => l.id === listId);
        if (idx >= 0) list[idx] = listObj;
        else list.unshift(listObj);
        persistIngredientListsLocal(list);
        closeIngredientListModal();
        refreshIngredientLists();
    };

    saveLocalAndRefresh();
    showToast(`✅ Lista para ${personName} guardada`, 'success');

    if (useFirebase && currentUser) {
        if (!ensureFirebaseAuth()) return;
        db.collection("ingredientLists").doc(listId).set(listObj)
            .catch(err => {
                console.error("Error guardando lista en Firestore:", err);
                showToast(`⚠️ Lista guardada localmente (sin sincronización nube)`, 'warning');
            });
    }
}

function toggleIngredientListItem(listId, itemIndex, checked) {
    const list = [...getIngredientLists()];
    const idx = list.findIndex(l => l.id === listId);
    if (idx < 0 || !list[idx].items?.[itemIndex]) return;
    const updated = {
        ...list[idx],
        items: list[idx].items.map((it, i) => i === itemIndex ? { ...it, checked } : it),
        updatedAt: new Date().toISOString()
    };
    list[idx] = updated;
    persistIngredientListsLocal(list);
    refreshIngredientLists();

    if (useFirebase && currentUser && db) {
        db.collection("ingredientLists").doc(listId).set(updated).catch(err => {
            console.warn("No se pudo sincronizar estado del check en Firestore:", err);
        });
    }
}

function deleteIngredientList(id) {
    if (!confirm('¿Eliminar esta lista de ingredientes?')) return;
    const removeLocal = () => {
        const next = getLocalIngredientLists().filter(l => l.id !== id);
        persistIngredientListsLocal(next);
        refreshIngredientLists();
    };
    if (useFirebase && currentUser) {
        if (!ensureFirebaseAuth()) return;
        db.collection("ingredientLists").doc(id).delete()
            .then(() => {
                removeLocal();
                showToast('🗑️ Lista eliminada', 'success');
            })
            .catch(err => {
                console.error("Error eliminando lista:", err);
                removeLocal();
                showToast('🗑️ Lista eliminada localmente', 'warning');
            });
    } else {
        removeLocal();
        showToast('🗑️ Lista eliminada', 'success');
    }
}

function copyIngredientListWhatsApp(id) {
    const list = getIngredientLists().find(l => l.id === id);
    if (!list) return;
    const lines = [
        `🧁 *Canelo Sweet — Lista de Ingredientes*`,
        `👤 *Para:* ${list.personName}${list.personContact ? ` (${list.personContact})` : ''}`,
        `📌 *Lista:* ${list.title}`,
        list.targetDate ? `📅 *Fecha:* ${list.targetDate}` : '',
        '',
        ...list.items.map(it => {
            const mark = it.checked ? '✅' : '▫️';
            const qtyPart = it.qty ? ` — ${it.qty} ${it.unit || ''}`.trimEnd() : '';
            const notePart = it.note ? ` (${it.note})` : '';
            return `${mark} ${it.name}${qtyPart}${notePart}`;
        }),
        list.notes ? `\n📝 *Notas:* ${list.notes}` : ''
    ].filter(Boolean).join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lines)
            .then(() => showToast('📋 Lista copiada — ¡lista para pegar en WhatsApp!', 'success'))
            .catch(() => fallbackCopyText(lines));
    } else {
        fallbackCopyText(lines);
    }
}

function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast('📋 Lista copiada — ¡lista para pegar en WhatsApp!', 'success');
    } catch {
        showToast('⚠️ No se pudo copiar automáticamente', 'warning');
    }
    document.body.removeChild(ta);
}

async function exportIngredientListDocument(id, format = 'pdf') {
    const list = getIngredientLists().find(l => l.id === id);
    if (!list) return;

    const businessName = (localStorage.getItem('sweetcalc_business_name') || 'Canelo Sweet').trim();
    const doneCount = list.items.filter(i => i.checked).length;

    const markup = `
        <div style="width:800px;background:#ffffff;color:#1E2438;padding:44px 48px;box-sizing:border-box;font-family:Inter,-apple-system,sans-serif;">
            <div style="height:6px;border-radius:6px;background:linear-gradient(90deg,#696FC7,#2A9D8F,#F2AEBB);margin-bottom:28px;"></div>

            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding-bottom:22px;border-bottom:2px solid #E8EAF6;margin-bottom:24px;">
                <div style="display:flex;align-items:center;gap:14px;">
                    <img src="/logo-main.png" alt="Logo" style="width:56px;height:56px;border-radius:14px;object-fit:cover;border:2px solid #E8EAF6;">
                    <div>
                        <div style="font-family:Outfit,sans-serif;font-size:26px;font-weight:800;color:#4E54A6;line-height:1.1;">${escapeHtml(businessName)}</div>
                        <div style="font-size:13px;font-weight:600;color:#6C768F;margin-top:3px;">Lista de Ingredientes Personalizada</div>
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="display:inline-block;background:#E6F5F3;border:1px solid #BCE5DF;color:#187C6D;font-weight:800;font-size:13px;padding:5px 14px;border-radius:999px;margin-bottom:6px;">
                        ${list.items.length} ingredientes (${doneCount} listos)
                    </div>
                    ${list.targetDate ? `<div style="font-size:13px;color:#5B6380;"><strong>Fecha:</strong> ${escapeHtml(list.targetDate)}</div>` : ''}
                </div>
            </div>

            <div style="background:#F8F9FD;border:1px solid #E5E8F4;border-radius:14px;padding:18px 22px;margin-bottom:24px;display:flex;justify-content:space-between;gap:20px;">
                <div>
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6C768F;margin-bottom:4px;">Lista para</div>
                    <div style="font-family:Outfit,sans-serif;font-size:20px;font-weight:800;color:#1E2438;">${escapeHtml(list.personName)}</div>
                    <div style="font-size:14px;font-weight:600;color:#4E54A6;margin-top:2px;">${escapeHtml(list.title)}</div>
                </div>
                ${list.personContact ? `
                    <div style="text-align:right;">
                        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6C768F;margin-bottom:4px;">Contacto / Rol</div>
                        <div style="font-size:15px;font-weight:600;color:#2B2D42;">${escapeHtml(list.personContact)}</div>
                    </div>
                ` : ''}
            </div>

            <div style="border:1.5px solid #E5E8F4;border-radius:14px;overflow:hidden;margin-bottom:24px;">
                <div style="display:grid;grid-template-columns:34px 1.8fr 0.9fr 1.2fr;gap:12px;background:#F5F6FC;padding:12px 18px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#5B6380;border-bottom:1.5px solid #E5E8F4;">
                    <span>✓</span>
                    <span>Ingrediente</span>
                    <span style="text-align:right;">Cantidad</span>
                    <span>Nota / Detalle</span>
                </div>
                ${list.items.map((it, idx) => `
                    <div style="display:grid;grid-template-columns:34px 1.8fr 0.9fr 1.2fr;gap:12px;align-items:center;padding:12px 18px;${idx < list.items.length - 1 ? 'border-bottom:1px solid #EEF0F8;' : ''}background:${idx % 2 === 0 ? '#ffffff' : '#FCFDFE'};font-size:14px;">
                        <span style="width:18px;height:18px;border-radius:5px;border:2px solid ${it.checked ? '#218E81' : '#B8C0D9'};background:${it.checked ? '#218E81' : '#ffffff'};color:#ffffff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;">${it.checked ? '✓' : ''}</span>
                        <span style="font-weight:600;color:${it.checked ? '#8D99AE' : '#1E2438'};${it.checked ? 'text-decoration:line-through;' : ''}">${escapeHtml(it.name)}</span>
                        <span style="text-align:right;font-weight:700;color:#4E54A6;">${escapeHtml(it.qty ? `${it.qty} ${it.unit || ''}`.trim() : '—')}</span>
                        <span style="font-size:13px;color:#6C768F;">${escapeHtml(it.note || '—')}</span>
                    </div>
                `).join('')}
            </div>

            ${list.notes ? `
                <div style="margin-bottom:24px;background:#FFFDF7;border:1px solid #F3E5C0;border-left:4px solid #E0A82E;border-radius:10px;padding:14px 18px;">
                    <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#946400;margin-bottom:4px;">Indicaciones</div>
                    <div style="font-size:13.5px;line-height:1.55;color:#42361B;white-space:pre-wrap;word-break:break-word;">${escapeHtml(list.notes)}</div>
                </div>
            ` : ''}

            <div style="border-top:1px solid #E8EAF6;padding-top:14px;text-align:center;font-size:11.5px;color:#7B849C;">
                Lista generada con <strong style="color:#4E54A6;">${escapeHtml(businessName)}</strong>
            </div>
        </div>
    `;

    try {
        showToast(`⏳ Generando ${format.toUpperCase()}...`, 'info');
        const slug = `Ingredientes-${sanitizeFileSlug(list.personName)}`;
        await renderMarkupToExport(markup, slug, format);
        showToast(`✅ Lista descargada en ${format.toUpperCase()}`, 'success');
    } catch (err) {
        console.error('Error exportando lista:', err);
        showToast(`❌ Error al generar ${format.toUpperCase()}`, 'error');
    }
}

function refreshIngredientLists() {
    const grid = document.getElementById('ingredient-lists-grid');
    const emptyState = document.getElementById('inglists-empty');
    if (!grid) return;

    const allLists = [...getIngredientLists()].sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    const totalItems = allLists.reduce((acc, l) => acc + (l.items?.length || 0), 0);
    const pendingLists = allLists.filter(l => (l.items || []).some(i => !i.checked)).length;

    const totalEl = document.getElementById('inglists-total-count');
    const pendingEl = document.getElementById('inglists-pending-count');
    const itemsEl = document.getElementById('inglists-items-count');
    if (totalEl) totalEl.textContent = String(allLists.length);
    if (pendingEl) pendingEl.textContent = String(pendingLists);
    if (itemsEl) itemsEl.textContent = String(totalItems);

    const searchTerm = (document.getElementById('inglists-search')?.value || '').trim().toLowerCase();
    const filtered = allLists.filter(l => {
        const items = l.items || [];
        const allChecked = items.length > 0 && items.every(i => i.checked);
        if (currentIngredientListFilter === 'pending' && allChecked) return false;
        if (currentIngredientListFilter === 'completed' && !allChecked) return false;
        if (!searchTerm) return true;
        return (l.personName || '').toLowerCase().includes(searchTerm) ||
            (l.title || '').toLowerCase().includes(searchTerm) ||
            items.some(i => (i.name || '').toLowerCase().includes(searchTerm));
    });

    if (filtered.length === 0) {
        grid.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');
    grid.innerHTML = filtered.map(l => {
        const items = l.items || [];
        const doneCount = items.filter(i => i.checked).length;
        const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
        const initial = (l.personName || 'P').trim().charAt(0).toUpperCase();
        const isDone = items.length > 0 && doneCount === items.length;

        return `
            <article class="inglist-card">
                <div class="inglist-card-head">
                    <div class="inglist-person-row">
                        <div class="inglist-avatar">${escapeHtml(initial)}</div>
                        <div class="inglist-title-wrap">
                            <div class="inglist-person-name">${escapeHtml(l.personName)}</div>
                            <div class="inglist-subtitle">${escapeHtml(l.title || 'Lista de Ingredientes')}</div>
                        </div>
                    </div>
                    <span class="status-badge ${isDone ? 'status-ready' : 'status-pending'}">${isDone ? 'Completa' : 'Pendiente'}</span>
                </div>

                <div class="inglist-meta">
                    ${l.personContact ? `<span><i class="ri-phone-line"></i> ${escapeHtml(l.personContact)}</span>` : ''}
                    ${l.targetDate ? `<span><i class="ri-calendar-line"></i> ${escapeHtml(l.targetDate)}</span>` : ''}
                </div>

                <div class="inglist-progress-wrap">
                    <div class="inglist-progress-text">
                        <span>Progreso de ingredientes</span>
                        <span>${doneCount}/${items.length} (${pct}%)</span>
                    </div>
                    <div class="inglist-progress-track">
                        <div class="inglist-progress-fill" style="width:${pct}%"></div>
                    </div>
                </div>

                <div class="inglist-items-preview">
                    ${items.map((it, idx) => `
                        <label class="inglist-check-item ${it.checked ? 'checked' : ''}">
                            <input type="checkbox" data-il-check="${escapeHtml(l.id)}" data-il-idx="${idx}" ${it.checked ? 'checked' : ''}>
                            <div class="il-item-main">
                                <span class="il-item-label">${escapeHtml(it.name)}${it.note ? ` <small style="color:var(--text-muted);font-weight:500;">(${escapeHtml(it.note)})</small>` : ''}</span>
                                ${it.qty ? `<span class="il-item-qty">${escapeHtml(it.qty)} ${escapeHtml(it.unit || '')}</span>` : ''}
                            </div>
                        </label>
                    `).join('')}
                </div>

                ${l.notes ? `<div class="inglist-notes-pill"><i class="ri-sticky-note-line"></i> ${escapeHtml(l.notes)}</div>` : ''}

                <div class="inglist-card-actions">
                    <button type="button" class="btn btn-primary" data-il-copy="${escapeHtml(l.id)}" title="Copiar para WhatsApp"><i class="ri-whatsapp-line"></i> Copiar</button>
                    <button type="button" class="btn btn-secondary" data-il-export="${escapeHtml(l.id)}" data-il-fmt="pdf" title="Descargar PDF"><i class="ri-file-pdf-2-line"></i> PDF</button>
                    <button type="button" class="btn btn-secondary" data-il-export="${escapeHtml(l.id)}" data-il-fmt="png" title="Descargar PNG"><i class="ri-image-line"></i> PNG</button>
                    <button type="button" class="btn btn-secondary" data-il-export="${escapeHtml(l.id)}" data-il-fmt="jpg" title="Descargar JPG"><i class="ri-image-2-line"></i> JPG</button>
                    <button type="button" class="btn btn-ghost" data-il-edit="${escapeHtml(l.id)}" title="Editar lista"><i class="ri-edit-line"></i></button>
                    <button type="button" class="btn-card-del" data-il-del="${escapeHtml(l.id)}" title="Eliminar lista"><i class="ri-delete-bin-6-line"></i></button>
                </div>
            </article>
        `;
    }).join('');

    grid.querySelectorAll('[data-il-check]').forEach(cb => {
        cb.addEventListener('change', () => {
            toggleIngredientListItem(cb.dataset.ilCheck, parseInt(cb.dataset.ilIdx, 10), cb.checked);
        });
    });
    grid.querySelectorAll('[data-il-copy]').forEach(btn => {
        btn.addEventListener('click', () => copyIngredientListWhatsApp(btn.dataset.ilCopy));
    });
    grid.querySelectorAll('[data-il-export]').forEach(btn => {
        btn.addEventListener('click', () => exportIngredientListDocument(btn.dataset.ilExport, btn.dataset.ilFmt));
    });
    grid.querySelectorAll('[data-il-edit]').forEach(btn => {
        btn.addEventListener('click', () => openIngredientListModal(btn.dataset.ilEdit));
    });
    grid.querySelectorAll('[data-il-del]').forEach(btn => {
        btn.addEventListener('click', () => deleteIngredientList(btn.dataset.ilDel));
    });
}

/* ═══════════════════════════════════════════════════════════
   INITIALIZATION
   ═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    // Fast splash fade-out right after boot so the app feels instant
    requestAnimationFrame(() => {
        setTimeout(() => {
            const splash = document.getElementById('splash-screen');
            if (splash) splash.classList.add('hidden');
        }, 180);
    });

    loadLocalData();
    initFirebase();
    initAuth();
    initSettings();
    initActivityTracker();
    initTheme();
    initCalculator();
    initInventory();
    initRecipesCatalog();
    initIngredientLists();
    initClients();
    initOrders();
    initFinances();
    initFormModal();
    initNavigation();

    // Global escape key handler
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
            closeInvoice();
            closeSavedQuotesModal();
            closeIngredientListModal();
            closeFormModal();
            const mobMenu = document.getElementById('mob-more-menu');
            if (mobMenu) mobMenu.classList.add('hidden');
        }
    });

    // Register Service Worker for PWA support
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(reg => console.log('Service Worker registrado correctamente:', reg.scope))
                .catch(err => console.error('Error al registrar Service Worker:', err));
        });
    }
});
