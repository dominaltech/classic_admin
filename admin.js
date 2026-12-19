// CLASSIC COLLECTION SOLAPUR ADMIN DASHBOARD CORE JAVASCRIPT SYSTEM

(function() {
  'use strict';

  // 1. EMBEDDED SUPABASE CREDENTIALS
  const SUPABASE_URL = "https://mizbiarhnxzrpfuodqnj.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1pemJpYXJobnh6cnBmdW9kcW5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0OTg3NTYsImV4cCI6MjEwNDA3NDc1Nn0.plMkDTZJ7wy2D6yLWtRmJU_gvJ9z-zZYXumbOlWHCrU";

  window.UR_CONFIG = window.UR_CONFIG || {};
  window.UR_CONFIG.SUPABASE_URL = SUPABASE_URL;
  window.UR_CONFIG.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
  window.UR_CONFIG.BRAND_NAME = "Classic Collection Solapur";
  window.CLASSIC_CONFIG = window.UR_CONFIG;

  window.urSbClient = null;
  window.adminSupabase = null;

  function createAdminSupabaseClient() {
    if (window.adminSupabase) return window.adminSupabase;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      try {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        window.urSbClient = client;
        window.adminSupabase = client;
        console.log('Admin Supabase client initialized successfully');
        return client;
      } catch (e) {
        console.error('Error creating admin Supabase client:', e);
      }
    }
    return null;
  }

  // Synchronous attempt
  createAdminSupabaseClient();

  // Retry loop for CDN script evaluation
  let retryCount = 0;
  const initInterval = setInterval(function() {
    if (createAdminSupabaseClient() || retryCount > 20) {
      clearInterval(initInterval);
      document.dispatchEvent(new CustomEvent('adminSupabaseReady'));
    }
    retryCount++;
  }, 100);

  // 2. VAPID BASE64 HELPER CONVERTER
  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  // 3. ALLOW PUSH NOTIFICATIONS HANDLER FOR ADMIN SETTINGS (REGISTER DEVICE TO SUPABASE)
  window.requestAdminNotificationPermission = async function() {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      window.adminToast('Web Push Notifications not supported in this browser.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const reg = await navigator.serviceWorker.ready;
        const vapidPublicKey = window.UR_CONFIG.VAPID_PUBLIC_KEY;

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        });

        const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
        if (client) {
          await client.from('admin_push_subscriptions').upsert({
            user_agent: navigator.userAgent,
            endpoint: sub.endpoint,
            keys: JSON.parse(JSON.stringify(sub.toJSON().keys)),
            updated_at: new Date()
          }, { onConflict: 'endpoint' });
        }

        window.adminToast('Order Notifications Allowed & Device Registered!');
        const btn = document.getElementById('pushNotifyBtn');
        if (btn) {
          btn.textContent = 'NOTIFICATIONS ENABLED ';
          btn.style.background = '#2b9348';
        }
      } else {
        window.adminToast('Notification permission denied.');
      }
    } catch(err) {
      console.error(err);
      window.adminToast('Notification registration error: ' + err.message);
    }
  };

  // 4. FETCH ADMIN USERS (PROFILES TABLE QUERY WITH ALL COLUMNS)
  window.fetchAdminUsers = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      return { data: [], error: { message: 'Supabase client not initialized' } };
    }
    try {
      const { data, error } = await client
        .from('profiles')
        .select('id, full_name, phone, role, default_address, address, pincode, created_at, updated_at')
        .order('created_at', { ascending: false });
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminUsers error:', err);
      return { data: [], error: err };
    }
  };

  // 5. FETCH ADMIN PRODUCTS ROUTINE
  window.fetchAdminProducts = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      return { data: [], error: { message: 'Supabase client not initialized' } };
    }
    try {
      let { data, error } = await client
        .from('products')
        .select('*, product_colors(id, color_name, color_hex, image_url, is_default, is_in_stock, display_order), product_images(id)')
        .order('created_at', { ascending: false });

      if (error) {
        const fallback = await client
          .from('products')
          .select('*')
          .order('created_at', { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }

      const normalized = (data || []).map(p => ({
        ...p,
        product_colors: Array.isArray(p.product_colors)
          ? [...p.product_colors].sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
          : []
      }));
      return { data: normalized, error };
    } catch (err) {
      console.error('fetchAdminProducts error:', err);
      return { data: [], error: err };
    }
  };

  // 6. FETCH ADMIN CATEGORIES ROUTINE
  window.fetchAdminCategories = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      return { data: [], error: { message: 'Supabase client not initialized' } };
    }
    try {
      const { data, error } = await client
        .from('categories')
        .select('*')
        .order('display_order', { ascending: true });
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminCategories error:', err);
      return { data: [], error: err };
    }
  };

  // 7. FETCH ADMIN ORDERS ROUTINE WITH ORDER ITEMS (PRODUCTS & SIZES)
  window.fetchAdminOrders = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      return { data: [], error: { message: 'Supabase client not initialized' } };
    }
    try {
      let { data, error } = await client
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });

      // Fallback: If relation query encounters any issue, fetch orders & order_items separately and merge
      if (error || !data) {
        console.warn('Nested order_items query failed or returned error, executing fallback merge query:', error);
        const ordersRes = await client
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });

        if (ordersRes.data) {
          const itemsRes = await client.from('order_items').select('*');
          const items = itemsRes.data || [];
          data = ordersRes.data.map(order => ({
            ...order,
            order_items: items.filter(item => item.order_id === order.id)
          }));
          error = null;
        } else {
          return { data: [], error: ordersRes.error };
        }
      }
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminOrders error:', err);
      return { data: [], error: err };
    }
  };

  window.updateAdminOrderStatus = async function(orderId, status) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('orders')
        .update({ order_status: status, updated_at: new Date() })
        .eq('id', orderId)
        .select()
        .single();
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  window.updateAdminOrderTracking = async function(orderId, courierName, trackingNumber) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('orders')
        .update({ 
          courier_name: courierName || null, 
          tracking_number: trackingNumber || null,
          updated_at: new Date().toISOString() 
        })
        .eq('id', orderId)
        .select()
        .single();
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  window.updateAdminOrderDetails = async function(orderId, updatePayload) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('orders')
        .update({ ...updatePayload, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .select()
        .single();
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  window.deleteAdminOrder = async function(orderId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      // 1. Delete associated order_items and payments if present
      await client.from('order_items').delete().eq('order_id', orderId);
      await client.from('payments').delete().eq('order_id', orderId);

      // 2. Delete the order record
      const { data, error } = await client
        .from('orders')
        .delete()
        .eq('id', orderId);
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  // 8. COUPONS & EVENT BANNERS MANAGEMENT ROUTINES
  window.fetchAdminCoupons = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { data: [], error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('coupons')
        .select('*')
        .order('created_at', { ascending: false });
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminCoupons error:', err);
      return { data: [], error: err };
    }
  };

  window.saveAdminCoupon = async function(couponData) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      let res;
      if (couponData.id) {
        res = await client
          .from('coupons')
          .update({ ...couponData, updated_at: new Date().toISOString() })
          .eq('id', couponData.id)
          .select()
          .single();
      } else {
        res = await client
          .from('coupons')
          .insert([couponData])
          .select()
          .single();
      }
      return res;
    } catch (err) {
      return { error: err };
    }
  };

  window.deleteAdminCoupon = async function(couponId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('coupons')
        .delete()
        .eq('id', couponId);
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  window.toggleAdminCouponField = async function(couponId, fieldName, currentVal) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase not initialized' } };
    try {
      const { data, error } = await client
        .from('coupons')
        .update({ [fieldName]: !currentVal, updated_at: new Date().toISOString() })
        .eq('id', couponId)
        .select()
        .single();
      return { data, error };
    } catch (err) {
      return { error: err };
    }
  };

  // 9. FETCH PRODUCT GALLERY IMAGES
  window.fetchProductImages = async function(productId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client || !productId) return { data: [], error: null };
    try {
      const { data, error } = await client
        .from('product_images')
        .select('*')
        .eq('product_id', productId)
        .order('display_order', { ascending: true });
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchProductImages error:', err);
      return { data: [], error: err };
    }
  };

  // 9. TOAST UTILITY
  window.adminToast = function(msg, isError = false) {
    let container = document.getElementById('adminToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'adminToastContainer';
      container.style.cssText = 'position:fixed; top:20px; right:20px; z-index:99999; display:flex; flex-direction:column; gap:10px; max-width:380px;';
      document.body.appendChild(container);
    }
    let toast = document.createElement('div');
    const bg = isError ? '#d90429' : '#111';
    toast.style.cssText = `background:${bg}; color:#fff; padding:12px 20px; border-radius:6px; font-weight:600; font-size:0.85rem; box-shadow:0 4px 16px rgba(0,0,0,0.2); animation:fadeIn 0.3s ease;`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  };

  // 10. DRAWER CONTROLS
  window.openDrawer = function() {
    let drawer = document.getElementById('adminDrawer');
    if (drawer) drawer.classList.add('active');
  };
  window.closeDrawer = function() {
    let drawer = document.getElementById('adminDrawer');
    if (drawer) drawer.classList.remove('active');
  };

  // 10.5 CLIENT-SIDE HIGH-PERFORMANCE CANVAS WEBP/JPEG COMPRESSION ENGINE
  window.compressImageFile = async function(file, options = {}) {
    if (!file || !(file instanceof File) || !file.type.startsWith('image/')) {
      return file;
    }

    // Configurable targets (defaults: max dimension 1200px for products, 1920px for banners, quality 0.82)
    const maxWidth = options.maxWidth || (options.isBanner ? 1920 : 1200);
    const maxHeight = options.maxHeight || (options.isBanner ? 1000 : 1500);
    const quality = options.quality || 0.82;

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = function(event) {
        const img = new Image();
        img.onload = function() {
          let width = img.width;
          let height = img.height;

          // Scale down proportionally if larger than target resolution
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');

          // Enable high-quality image smoothing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // Determine target MIME type (WebP by default with progressive fallback)
          let targetType = 'image/webp';
          let extension = 'webp';
          
          canvas.toBlob(function(blob) {
            if (!blob) {
              console.warn('Canvas blob creation failed, falling back to original file');
              return resolve(file);
            }

            // Create compressed File object with proper name and extension
            const originalName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
            const compressedFile = new File([blob], `${originalName}.${extension}`, {
              type: targetType,
              lastModified: Date.now()
            });

            console.log(`[Image Compressor] Original: ${(file.size / 1024).toFixed(1)} KB -> Compressed: ${(compressedFile.size / 1024).toFixed(1)} KB (Saved ${(((file.size - compressedFile.size)/file.size)*100).toFixed(1)}%)`);
            resolve(compressedFile);
          }, targetType, quality);
        };
        img.onerror = function() {
          console.warn('Error loading image for compression, using original');
          resolve(file);
        };
        img.src = event.target.result;
      };
      reader.onerror = function() {
        console.warn('FileReader error, using original file');
        resolve(file);
      };
      reader.readAsDataURL(file);
    });
  };

  // 11. ROBUST SUPABASE STORAGE UPLOADER WITH AUTOMATIC WEBP COMPRESSION & IMMUTABLE CDN CACHING
  window.uploadFileToStorage = async function(fileOrInput, bucket = 'product-images', folder = 'products', options = {}) {
    let file = null;
    if (fileOrInput instanceof File) {
      file = fileOrInput;
    } else if (fileOrInput && fileOrInput.files && fileOrInput.files.length > 0) {
      file = fileOrInput.files[0];
    }

    if (!file) return null;

    // Automatic Client-Side Compression before network transfer
    const isBanner = folder === 'banners' || folder === 'categories';
    const compressedFile = await window.compressImageFile(file, { isBanner, ...options });
    file = compressedFile || file;

    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      console.warn('Supabase client unavailable. Falling back to default asset.');
      return 'images/logo.jpg';
    }

    // Clean file extension & safe filename
    const originalExt = (file.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanExt = originalExt.length > 0 ? originalExt : 'webp';
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 30);
    const filePath = `${folder}/${timestamp}_${randomStr}_${sanitizedName}.${cleanExt}`;

    try {
      let activeBucket = bucket;
      let uploadResult = await client.storage
        .from(activeBucket)
        .upload(filePath, file, {
          cacheControl: '300, must-revalidate',
          upsert: true,
          contentType: file.type || 'image/webp'
        });

      // Automatic fallback to product-images if requested bucket fails
      if (uploadResult.error && activeBucket !== 'product-images') {
        console.warn(`Bucket ${activeBucket} failed (${uploadResult.error.message || ''}). Retrying fallback upload to 'product-images'...`);
        activeBucket = 'product-images';
        uploadResult = await client.storage
          .from(activeBucket)
          .upload(filePath, file, {
            cacheControl: '300, must-revalidate',
            upsert: true,
            contentType: file.type || 'image/webp'
          });
      }

      if (uploadResult.error) {
        console.error(`Storage upload error (${activeBucket}):`, uploadResult.error);
        window.adminToast(`Storage Upload Error: ${uploadResult.error.message || 'Check bucket & RLS settings'}`, true);
        return null;
      }

      const { data: publicUrlData } = client.storage
        .from(activeBucket)
        .getPublicUrl(filePath);

      if (publicUrlData && publicUrlData.publicUrl) {
        return publicUrlData.publicUrl;
      }
      return null;
    } catch (err) {
      console.error('Storage Exception:', err);
      window.adminToast(`Upload failed: ${err.message || 'Network error'}`, true);
      return null;
    }
  };

  // Backwards compatibility alias
  window.uploadProductImage = async function(fileInput) {
    const url = await window.uploadFileToStorage(fileInput, 'product-images', 'products');
    return url || 'images/logo.jpg';
  };

  // 12. MULTI-FILE UPLOADER FOR UNLIMITED GALLERY & BULK UPLOADS
  window.uploadMultipleFiles = async function(fileList, bucket = 'product-images', folder = 'products', onProgress = null) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return [];

    const results = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (onProgress && typeof onProgress === 'function') {
        onProgress(i + 1, files.length, file.name);
      }
      const url = await window.uploadFileToStorage(file, bucket, folder);
      results.push({
        file: file,
        fileName: file.name,
        url: url,
        success: !!url
      });
    }
    return results;
  };

  // 13. SYNC / SAVE PRODUCT GALLERY IMAGES TO DATABASE
  window.saveProductGalleryImages = async function(productId, imageUrls) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client || !productId || !imageUrls || imageUrls.length === 0) return { count: 0 };

    try {
      const rows = imageUrls.map((url, idx) => ({
        product_id: productId,
        image_url: url,
        display_order: idx + 1,
        created_at: new Date()
      }));

      const { data, error } = await client
        .from('product_images')
        .insert(rows);

      if (error) {
        console.error('Error inserting product gallery images:', error);
        return { error };
      }
      return { count: rows.length, data };
    } catch (err) {
      console.error('saveProductGalleryImages exception:', err);
      return { error: err };
    }
  };

  // 13.5 MULTI-COLOR VARIANTS HELPERS & SHARED UI CONTROLLER
  window.COLOR_PRESETS = [
    { name: 'Black', hex: '#111111' },
    { name: 'White', hex: '#f8fafc' },
    { name: 'Navy Blue', hex: '#1e3a8a' },
    { name: 'Sky Blue', hex: '#38bdf8' },
    { name: 'Maroon', hex: '#7f1d1d' },
    { name: 'Crimson Red', hex: '#dc2626' },
    { name: 'Olive Green', hex: '#4d7c0f' },
    { name: 'Cream', hex: '#f5f0e1' },
    { name: 'Charcoal Grey', hex: '#4b5563' },
    { name: 'Mustard Gold', hex: '#ca8a04' },
    { name: 'Brown', hex: '#5c3a21' }
  ];

  window.fetchProductColors = async function(productId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client || !productId) return { data: [], error: null };
    try {
      const { data, error } = await client
        .from('product_colors')
        .select('*')
        .eq('product_id', productId)
        .order('display_order', { ascending: true });
      if (error) {
        console.warn('fetchProductColors fallback (table may need migration 17):', error.message);
        return { data: [], error };
      }
      return { data: data || [], error: null };
    } catch (err) {
      console.error('fetchProductColors error:', err);
      return { data: [], error: err };
    }
  };

  window.saveProductColors = async function(productId, items, removedIds = []) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client || !productId) return { count: 0, error: { message: 'Missing client or productId' } };

    try {
      if (Array.isArray(removedIds) && removedIds.length > 0) {
        const { error: delErr } = await client
          .from('product_colors')
          .delete()
          .in('id', removedIds);
        if (delErr) return { count: 0, error: delErr };
      }

      let savedCount = 0;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const payload = {
          product_id: productId,
          color_name: item.color_name.trim(),
          color_hex: item.color_hex || '#111111',
          image_url: item.image_url,
          is_default: !!item.is_default,
          is_in_stock: item.is_in_stock !== false,
          display_order: i + 1
        };

        if (item.id) {
          const { error: updErr } = await client
            .from('product_colors')
            .update(payload)
            .eq('id', item.id);
          if (updErr) return { count: savedCount, error: updErr };
        } else {
          const { error: insErr } = await client
            .from('product_colors')
            .insert([payload]);
          if (insErr) return { count: savedCount, error: insErr };
        }
        savedCount++;
      }

      return { count: savedCount, error: null };
    } catch (err) {
      console.error('saveProductColors exception:', err);
      return { count: 0, error: err };
    }
  };

  window.createColorVariantsController = function(config) {
    const listEl = document.getElementById(config.listId);
    const presetBarEl = config.presetBarId ? document.getElementById(config.presetBarId) : null;
    const countBadgeEl = config.countBadgeId ? document.getElementById(config.countBadgeId) : null;
    let items = [];
    let removedIds = [];
    let uidCounter = 1;

    function escAttr(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function ensureSingleDefault() {
      if (items.length === 0) return;
      if (!items.some(i => i.is_default)) {
        items[0].is_default = true;
      }
    }

    function updateBadge() {
      if (!countBadgeEl) return;
      countBadgeEl.textContent = `${items.length} Color(s)`;
    }

    function renderPresets() {
      if (!presetBarEl) return;
      presetBarEl.innerHTML = '';
      window.COLOR_PRESETS.forEach(p => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-preset-chip';
        btn.innerHTML = `<span class="color-preset-swatch" style="background:${p.hex};"></span><span>+ ${p.name}</span>`;
        btn.addEventListener('click', () => addItem({ color_name: p.name, color_hex: p.hex }));
        presetBarEl.appendChild(btn);
      });
    }

    function render() {
      if (!listEl) return;
      updateBadge();
      if (items.length === 0) {
        listEl.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted); padding:10px; background:#fff; border:1px dashed var(--border-medium); border-radius:4px;">No color variants added yet. Click a quick color above or "+ Add Color Variant" to upload photos for multiple colors.</div>';
        return;
      }

      listEl.innerHTML = '';
      items.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = `color-variant-card${item.is_default ? ' is-default' : ''}`;
        const thumbSrc = item.previewUrl || item.image_url || '';
        const inputId = `cvFile_${config.listId}_${item.localId}`;

        card.innerHTML = `
          <label for="${inputId}" class="color-variant-thumb-wrap" title="Click to upload photo for this color">
            ${thumbSrc
              ? `<img src="${escAttr(thumbSrc)}" alt="${escAttr(item.color_name || 'Color photo')}">`
              : '<span class="color-variant-thumb-placeholder">Upload<br>Photo *</span>'}
          </label>
          <input type="file" id="${inputId}" accept="image/*" style="display:none;">
          <div class="color-variant-fields">
            <div class="color-variant-row-top">
              <input type="color" class="color-hex-picker" value="${escAttr(item.color_hex || '#111111')}" title="Pick dot color">
              <input type="text" class="form-control js-color-name" value="${escAttr(item.color_name || '')}" placeholder="Color Name (e.g. Navy Blue)" style="flex:1; min-width:130px; padding:6px 10px; font-size:0.82rem;">
            </div>
            <div class="color-variant-controls">
              <label for="${inputId}" class="color-variant-upload-btn">${thumbSrc ? 'Change Photo' : 'Choose Photo *'}</label>
              <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; margin:0;">
                <input type="radio" name="cvDefault_${escAttr(config.listId)}" ${item.is_default ? 'checked' : ''}>
                <span>Default</span>
              </label>
              <label style="display:inline-flex; align-items:center; gap:4px; cursor:pointer; margin:0;">
                <input type="checkbox" class="js-color-stock" ${item.is_in_stock !== false ? 'checked' : ''}>
                <span>In Stock</span>
              </label>
              <button type="button" class="color-variant-remove-btn">Remove</button>
            </div>
          </div>
        `;

        const fileInput = card.querySelector(`#${inputId}`);
        const hexInput = card.querySelector('.color-hex-picker');
        const nameInput = card.querySelector('.js-color-name');
        const defaultRadio = card.querySelector(`input[name="cvDefault_${config.listId}"]`);
        const stockCheck = card.querySelector('.js-color-stock');
        const removeBtn = card.querySelector('.color-variant-remove-btn');

        fileInput.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          if (item.previewUrl && item.previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(item.previewUrl);
          }
          item.file = f;
          item.previewUrl = URL.createObjectURL(f);
          render();
          if (typeof config.onChange === 'function') config.onChange(items);
        });

        hexInput.addEventListener('input', (e) => {
          item.color_hex = e.target.value;
        });

        nameInput.addEventListener('input', (e) => {
          item.color_name = e.target.value;
        });

        defaultRadio.addEventListener('change', () => {
          items.forEach((other, j) => { other.is_default = (j === idx); });
          render();
        });

        stockCheck.addEventListener('change', (e) => {
          item.is_in_stock = e.target.checked;
        });

        removeBtn.addEventListener('click', () => {
          if (item.id) removedIds.push(item.id);
          if (item.previewUrl && item.previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(item.previewUrl);
          }
          items.splice(idx, 1);
          ensureSingleDefault();
          render();
          if (typeof config.onChange === 'function') config.onChange(items);
        });

        listEl.appendChild(card);
      });
    }

    function addItem(seed = {}) {
      const newItem = {
        localId: uidCounter++,
        id: seed.id || null,
        color_name: seed.color_name || '',
        color_hex: seed.color_hex || '#111111',
        image_url: seed.image_url || '',
        file: null,
        previewUrl: '',
        is_default: seed.is_default !== undefined ? !!seed.is_default : (items.length === 0),
        is_in_stock: seed.is_in_stock !== undefined ? !!seed.is_in_stock : true
      };
      items.push(newItem);
      ensureSingleDefault();
      render();
      if (typeof config.onChange === 'function') config.onChange(items);
    }

    function reset(existingRows = []) {
      items.forEach(item => {
        if (item.previewUrl && item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      removedIds = [];
      items = (existingRows || []).map(row => ({
        localId: uidCounter++,
        id: row.id || null,
        color_name: row.color_name || '',
        color_hex: row.color_hex || '#111111',
        image_url: row.image_url || '',
        file: null,
        previewUrl: '',
        is_default: !!row.is_default,
        is_in_stock: row.is_in_stock !== false
      }));
      ensureSingleDefault();
      render();
    }

    function validate() {
      const meaningful = items.filter(i => i.color_name.trim() || i.file || i.image_url);
      for (let i = 0; i < meaningful.length; i++) {
        const it = meaningful[i];
        if (!it.color_name.trim()) {
          return { valid: false, message: `Please enter a Color Name for color #${i + 1}.` };
        }
        if (!it.file && !it.image_url) {
          return { valid: false, message: `Please upload a photo for color "${it.color_name.trim()}".` };
        }
      }
      return { valid: true, meaningful };
    }

    async function prepareAndUpload(statusCb) {
      const check = validate();
      if (!check.valid) return { error: { message: check.message } };

      const toSave = [];
      for (let i = 0; i < check.meaningful.length; i++) {
        const it = check.meaningful[i];
        let imgUrl = it.image_url;
        if (it.file) {
          if (typeof statusCb === 'function') statusCb(`UPLOADING COLOR PHOTO (${it.color_name.trim()})...`);
          const uploaded = await window.uploadFileToStorage(it.file, 'product-images', 'products');
          if (!uploaded) {
            return { error: { message: `Failed to upload photo for color "${it.color_name.trim()}".` } };
          }
          imgUrl = uploaded;
          it.image_url = uploaded;
          it.file = null;
        }
        toSave.push({
          id: it.id,
          color_name: it.color_name.trim(),
          color_hex: it.color_hex || '#111111',
          image_url: imgUrl,
          is_default: !!it.is_default,
          is_in_stock: it.is_in_stock !== false
        });
      }

      if (toSave.length > 0 && !toSave.some(c => c.is_default)) {
        toSave[0].is_default = true;
      }

      const def = toSave.find(c => c.is_default) || toSave[0] || null;
      return {
        toSave,
        defaultImageUrl: def ? def.image_url : null,
        error: null
      };
    }

    async function saveToDb(productId, preparedColors) {
      const toSave = preparedColors || [];
      if (toSave.length === 0 && removedIds.length === 0) {
        return { count: 0, defaultImageUrl: null, colors: [], error: null };
      }

      const res = await window.saveProductColors(productId, toSave, removedIds);
      if (res.error) return res;

      const def = toSave.find(c => c.is_default) || toSave[0];
      return {
        count: res.count,
        defaultImageUrl: def ? def.image_url : null,
        colors: toSave,
        error: null
      };
    }

    async function uploadAndSave(productId, statusCb) {
      const prep = await prepareAndUpload(statusCb);
      if (prep.error) return prep;
      return await saveToDb(productId, prep.toSave);
    }

    renderPresets();
    render();

    return {
      addItem,
      reset,
      validate,
      prepareAndUpload,
      saveToDb,
      uploadAndSave,
      getItems: () => items,
      hasPendingOrExistingImages: () => items.some(i => !!(i.file || i.image_url))
    };
  };

  // 13.6 SHARED SIZES, PER-SIZE PRICING & GALLERY CONTROLLERS
  window.parseSizeMeters = function(label) {
    const m = String(label || '').match(/(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : null;
  };

  window.calcSizePriceFromLabel = function(basePrice, label, pricingMode = 'per-meter') {
    const bp = parseFloat(basePrice);
    if (!bp || isNaN(bp) || bp <= 0) return '';
    if (pricingMode === 'single-piece') {
      return Math.round(bp * 100) / 100;
    }
    const meters = window.parseSizeMeters(label);
    if (meters && meters > 0) {
      return Math.round(bp * meters * 100) / 100;
    }
    return bp;
  };

  window.getSingleSizeSummary = function(sizesState, basePrice, pricingMode = 'per-meter') {
    if (!sizesState) return null;
    const activeKeys = Object.keys(sizesState).filter(
      k => sizesState[k] && sizesState[k].status !== 'unselected'
    );
    if (activeKeys.length !== 1) return null;
    const label = activeKeys[0];
    const item = sizesState[label];
    let resolved = item.price_override;
    if (resolved === null || resolved === undefined || isNaN(parseFloat(resolved))) {
      const calc = window.calcSizePriceFromLabel(basePrice, label, pricingMode);
      resolved = calc !== '' ? calc : (parseFloat(basePrice) || 0);
    }
    return {
      size: label,
      price: parseFloat(resolved) || 0,
      isInStock: item.status === 'in-stock',
      pricingMode
    };
  };

  window.createSizesController = function(config) {
    const rootEl = document.getElementById(config.containerId);
    let sizesState = {};
    let mode = config.initialMode || 'standard';
    let pricingMode = config.initialPricingMode || 'per-meter';
    let userCustomized = false;

    function cloneMap(src) {
      const copy = {};
      Object.keys(src || {}).forEach(k => {
        copy[k] = { ...src[k] };
      });
      return copy;
    }

    if (config.initialState) {
      sizesState = cloneMap(config.initialState);
    }

    function getBasePrice() {
      return typeof config.getBasePrice === 'function' ? parseFloat(config.getBasePrice()) : NaN;
    }

    function calcPrice(basePrice, label) {
      return window.calcSizePriceFromLabel(basePrice, label, pricingMode);
    }

    function notify() {
      if (typeof config.onChange === 'function') {
        config.onChange(cloneMap(sizesState), mode, pricingMode);
      }
    }

    const PANT_LABELS = ['1.2M', '1.3M', '1.4M', '1.5M', '2.0M'];
    let pantLabelSet = new Set(PANT_LABELS);

    function registerType(entry, t) {
      if (!entry || !t) return;
      if (!Array.isArray(entry.types)) entry.types = entry.type ? [entry.type] : [];
      if (!entry.types.includes(t)) entry.types.push(t);
    }

    function hasType(entry, t) {
      if (!entry) return false;
      if (entry.type === t) return true;
      return Array.isArray(entry.types) && entry.types.includes(t);
    }

    function applyPresets(presets) {
      (presets || []).forEach(p => {
        if (p.type === 'pant') pantLabelSet.add(p.size_label);
        if (!sizesState[p.size_label]) {
          sizesState[p.size_label] = {
            status: 'unselected',
            type: p.type,
            types: [p.type],
            price_override: null,
            manualPrice: false
          };
        } else {
          registerType(sizesState[p.size_label], p.type);
        }
      });
      // Always guarantee Pant presets are registered
      PANT_LABELS.forEach(lbl => {
        pantLabelSet.add(lbl);
        if (!sizesState[lbl]) {
          sizesState[lbl] = {
            status: 'unselected',
            type: 'pant',
            types: ['pant'],
            price_override: null,
            manualPrice: false
          };
        } else {
          registerType(sizesState[lbl], 'pant');
        }
      });
      if (pricingMode === 'single-piece') {
        enforceSinglePieceSelection(false);
      } else if (!userCustomized) {
        Object.keys(sizesState).forEach(label => {
          const item = sizesState[label];
          const matchPreset = (presets || []).find(p => p.size_label === label && (mode === 'all' || p.type === mode))
            || (presets || []).find(p => p.size_label === label);
          const isActivePreset = matchPreset ? matchPreset.is_active : true;
          if (mode === 'pant') {
            item.status = (isActivePreset && pantLabelSet.has(label)) ? 'in-stock' : 'unselected';
          } else if (item.type === 'standard' || item.type === 'suit' || item.type === 'pant') {
            item.status = (isActivePreset && (mode === 'all' || hasType(item, mode))) ? 'in-stock' : 'unselected';
          }
        });
      }
      render();
    }

    function enforceSinglePieceSelection(resetPriceToBase = true) {
      const keys = Object.keys(sizesState);
      if (keys.length === 0) return;

      const inStockVisible = keys.find(k => sizesState[k].status === 'in-stock' && (mode === 'all' || sizesState[k].type === mode || sizesState[k].type === 'custom'));
      const anyInStock = keys.find(k => sizesState[k].status === 'in-stock');
      const anyOutStock = keys.find(k => sizesState[k].status === 'out-of-stock');
      const visibleFirst = keys.find(k => mode === 'all' || sizesState[k].type === mode || sizesState[k].type === 'custom');
      const chosen = inStockVisible || anyInStock || anyOutStock || visibleFirst || keys[0];

      const bp = getBasePrice();
      keys.forEach(label => {
        if (label === chosen) {
          sizesState[label].status = 'in-stock';
          if (resetPriceToBase) {
            sizesState[label].manualPrice = false;
            const calc = calcPrice(bp, label);
            sizesState[label].price_override = calc !== '' ? calc : null;
          }
        } else {
          sizesState[label].status = 'unselected';
        }
      });
    }

    function setPricingMode(nextPricingMode) {
      if (nextPricingMode !== 'per-meter' && nextPricingMode !== 'single-piece') return;
      pricingMode = nextPricingMode;
      userCustomized = true;
      if (pricingMode === 'single-piece') {
        enforceSinglePieceSelection(true);
      } else {
        const bp = getBasePrice();
        Object.keys(sizesState).forEach(label => {
          const item = sizesState[label];
          if (!item.manualPrice) {
            const calc = calcPrice(bp, label);
            item.price_override = calc !== '' ? calc : null;
          }
        });
      }
      render();
      notify();
    }

    function clearAllSizes() {
      userCustomized = true;
      Object.keys(sizesState).forEach(label => {
        sizesState[label].status = 'unselected';
      });
      renderChips();
      notify();
    }

    function recalculateAll(force = false) {
      const bp = getBasePrice();
      Object.keys(sizesState).forEach(label => {
        const item = sizesState[label];
        if (force || !item.manualPrice) {
          const calc = calcPrice(bp, label);
          item.price_override = calc !== '' ? calc : null;
          if (force) item.manualPrice = false;
        }
      });
      renderPriceGrid();
      renderSingleNotice();
      notify();
    }

    function renderSingleNotice() {
      if (!rootEl) return;
      const noticeEl = rootEl.querySelector('.js-single-size-notice');
      if (!noticeEl) return;
      const single = window.getSingleSizeSummary(sizesState, getBasePrice(), pricingMode);
      if (single) {
        noticeEl.style.display = 'block';
        const modeDesc = pricingMode === 'single-piece'
          ? 'Fixed Piece Price (no per-meter multiplication)'
          : 'Single Cut Mode';
        noticeEl.innerHTML = `${modeDesc}: Website will show only <strong>${single.size}</strong> (auto-selected) at <strong>₹${single.price}</strong>. Colors remain selectable.`;
      } else {
        noticeEl.style.display = 'none';
        noticeEl.textContent = '';
      }
    }

    function renderPriceGrid() {
      if (!rootEl) return;
      const grid = rootEl.querySelector('.js-size-price-grid');
      if (!grid) return;

      const selectedKeys = Object.keys(sizesState).filter(
        k => sizesState[k].status !== 'unselected'
      );
      const countEl = rootEl.querySelector('.js-selected-size-count');
      if (countEl) {
        countEl.textContent = `(${selectedKeys.length} active)`;
      }
      const pricingTitleEl = rootEl.querySelector('.js-pricing-title');
      if (pricingTitleEl) {
        pricingTitleEl.textContent = pricingMode === 'single-piece'
          ? 'Fixed Piece Price (Exact ₹ inputted, no meter multiplication)'
          : 'Per-Size Pricing (Base Price × Meters, editable)';
      }

      if (selectedKeys.length === 0) {
        grid.innerHTML = '<div style="color:#888; font-size:0.75rem; grid-column:1/-1;">No sizes selected. Click any size chip above to enable it.</div>';
        renderSingleNotice();
        return;
      }

      const bp = getBasePrice();
      grid.innerHTML = '';
      selectedKeys.forEach(label => {
        const item = sizesState[label];
        if (item.price_override === undefined || (item.price_override === null && !item.manualPrice)) {
          const calc = calcPrice(bp, label);
          item.price_override = calc !== '' ? calc : null;
        }
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex; align-items:center; gap:5px; background:#fff; border:1px solid var(--border-light); padding:4px 7px; border-radius:4px;';
        wrap.innerHTML = `
          <span style="font-size:0.75rem; font-weight:800; min-width:34px;">${label}</span>
          <span style="font-size:0.75rem; color:#666;">₹</span>
          <input type="number" step="0.01" min="0" class="form-control" style="padding:3px 5px; font-size:0.78rem; height:25px; flex:1; min-width:45px;"
            value="${item.price_override !== null && item.price_override !== undefined ? item.price_override : ''}"
            placeholder="Auto">
          <button type="button" class="js-unselect-size-btn" title="Remove ${label}" style="background:none;border:none;color:#dc2626;font-weight:900;cursor:pointer;font-size:0.9rem;padding:0 2px;line-height:1;">×</button>
        `;
        const input = wrap.querySelector('input');
        input.addEventListener('input', (e) => {
          userCustomized = true;
          const val = parseFloat(e.target.value);
          item.price_override = isNaN(val) ? null : val;
          item.manualPrice = e.target.value !== '';
          renderSingleNotice();
          notify();
        });
        wrap.querySelector('.js-unselect-size-btn').addEventListener('click', () => {
          userCustomized = true;
          item.status = 'unselected';
          renderChips();
          notify();
        });
        grid.appendChild(wrap);
      });
      renderSingleNotice();
    }

    function renderChips() {
      if (!rootEl) return;
      const grid = rootEl.querySelector('.js-size-chips-grid');
      if (!grid) return;
      grid.innerHTML = '';

      const keys = Object.keys(sizesState);
      const filtered = keys.filter(label => {
        const item = sizesState[label];
        if (mode === 'all') return true;
        if (mode === 'pant') return hasType(item, 'pant') || pantLabelSet.has(label) || item.type === 'custom';
        if (mode === 'standard') return hasType(item, 'standard') || item.type === 'custom';
        if (mode === 'suit') return hasType(item, 'suit') || item.type === 'custom';
        return true;
      });

      if (filtered.length === 0) {
        grid.innerHTML = '<div style="color:#888; font-size:0.8rem;">No sizes in this mode. Add a custom size below.</div>';
        renderPriceGrid();
        return;
      }

      filtered.forEach(label => {
        const item = sizesState[label];
        const box = document.createElement('div');
        box.className = `size-chip-box ${item.status}`;
        box.textContent = label;
        box.title = pricingMode === 'single-piece'
          ? `Click to select only ${label} at exact price`
          : (item.status === 'in-stock'
            ? 'In Stock (Click for Out of Stock)'
            : (item.status === 'out-of-stock' ? 'Out of Stock (Click to Disable)' : 'Disabled (Click to Enable)'));
        box.addEventListener('click', () => {
          userCustomized = true;
          if (pricingMode === 'single-piece') {
            const bp = getBasePrice();
            Object.keys(sizesState).forEach(k => {
              if (k === label) {
                sizesState[k].status = 'in-stock';
                sizesState[k].manualPrice = false;
                const calc = calcPrice(bp, label);
                sizesState[k].price_override = calc !== '' ? calc : null;
              } else {
                sizesState[k].status = 'unselected';
              }
            });
          } else {
            if (item.status === 'in-stock') item.status = 'out-of-stock';
            else if (item.status === 'out-of-stock') item.status = 'unselected';
            else item.status = 'in-stock';
          }
          renderChips();
          notify();
        });
        grid.appendChild(box);
      });
      renderPriceGrid();
    }

    function render() {
      if (!rootEl) return;
      const chipsIdAttr = config.chipsGridId ? `id="${config.chipsGridId}"` : '';
      const priceIdAttr = config.priceGridId ? `id="${config.priceGridId}"` : '';
      const hintIdAttr = config.singleHintId ? `id="${config.singleHintId}"` : '';
      const customIdAttr = config.customInputId ? `id="${config.customInputId}"` : '';
      rootEl.innerHTML = `
        <div class="selling-mode-switch" role="group" aria-label="Selling Mode">
          <button type="button" class="selling-mode-btn ${pricingMode === 'per-meter' ? 'active' : ''}" data-selling-mode="per-meter">Per-Meter Cloth (Multiple Cuts)</button>
          <button type="button" class="selling-mode-btn ${pricingMode === 'single-piece' ? 'active' : ''}" data-selling-mode="single-piece">Single Piece / Fixed Size (1 Size, Exact Price)</button>
        </div>
        <div class="size-mode-tabs">
          <button type="button" class="size-mode-btn ${mode === 'standard' ? 'active' : ''}" data-mode="standard">Standard Cuts (1.2M - 2.5M)</button>
          <button type="button" class="size-mode-btn ${mode === 'pant' ? 'active' : ''}" data-mode="pant">Pant Cuts (1.2M - 2.0M)</button>
          <button type="button" class="size-mode-btn ${mode === 'suit' ? 'active' : ''}" data-mode="suit">Suit &amp; Blazer Cuts (2.8M - 5.0M)</button>
          <button type="button" class="size-mode-btn ${mode === 'all' ? 'active' : ''}" data-mode="all">All / Custom</button>
        </div>
        <div ${chipsIdAttr} class="size-box-grid js-size-chips-grid"></div>
        <div class="custom-size-row">
          <input type="text" ${customIdAttr} class="form-control js-custom-size-input" placeholder="Add custom size (e.g. 1.75M, FREE SIZE, L)" style="font-size:0.8rem; padding:6px 10px; text-transform:uppercase;">
          <button type="button" class="btn-admin js-add-custom-size-btn" style="padding:6px 12px; font-size:0.74rem;">+ ADD SIZE</button>
        </div>
        <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--border-light);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
            <span style="font-size:0.75rem; font-weight:700; color:#333;"><span class="js-pricing-title">Per-Size Pricing</span> <span class="js-selected-size-count" style="color:var(--accent-blue);font-weight:800;"></span></span>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="btn-admin js-clear-all-sizes-btn" style="padding:3px 9px; font-size:0.68rem; background:#b91c1c;">Unselect All</button>
              <button type="button" class="btn-admin js-recalc-prices-btn" style="padding:3px 9px; font-size:0.68rem; background:#555;">↻ Recalculate All</button>
            </div>
          </div>
          <div ${priceIdAttr} class="js-size-price-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap:8px;"></div>
          <div ${hintIdAttr} class="single-size-hint js-single-size-notice" style="display:none;"></div>
        </div>
      `;

      rootEl.querySelectorAll('.selling-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          setPricingMode(btn.getAttribute('data-selling-mode'));
        });
      });

      rootEl.querySelectorAll('.size-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          mode = btn.getAttribute('data-mode') || 'standard';
          render();
          notify();
        });
      });

      const customInput = rootEl.querySelector('.js-custom-size-input');
      const addCustomBtn = rootEl.querySelector('.js-add-custom-size-btn');
      const doAddCustom = () => {
        const label = (customInput.value || '').trim().toUpperCase();
        if (!label) return;
        userCustomized = true;
        const bp = getBasePrice();
        if (pricingMode === 'single-piece') {
          Object.keys(sizesState).forEach(k => { sizesState[k].status = 'unselected'; });
        }
        const calc = calcPrice(bp, label);
        if (!sizesState[label]) {
          sizesState[label] = {
            status: 'in-stock',
            type: 'custom',
            price_override: calc !== '' ? calc : null,
            manualPrice: false
          };
        } else {
          sizesState[label].status = 'in-stock';
          if (pricingMode === 'single-piece') {
            sizesState[label].price_override = calc !== '' ? calc : null;
            sizesState[label].manualPrice = false;
          }
        }
        customInput.value = '';
        renderChips();
        notify();
      };
      addCustomBtn.addEventListener('click', doAddCustom);
      customInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doAddCustom();
        }
      });

      rootEl.querySelector('.js-clear-all-sizes-btn').addEventListener('click', clearAllSizes);
      rootEl.querySelector('.js-recalc-prices-btn').addEventListener('click', () => recalculateAll(true));
      renderChips();
    }

    function applySnapshot(snapshot) {
      if (!snapshot) return;
      sizesState = cloneMap(snapshot.sizesState || {});
      if (snapshot.mode) mode = snapshot.mode;
      if (snapshot.pricingMode) pricingMode = snapshot.pricingMode;
      render();
    }

    function getSnapshot() {
      return {
        mode,
        pricingMode,
        sizesState: cloneMap(sizesState)
      };
    }

    function loadFromVariants(variants, presets, basePrice) {
      sizesState = {};
      userCustomized = true;
      (presets || []).forEach(pr => {
        sizesState[pr.size_label] = {
          status: 'unselected',
          type: pr.type,
          price_override: null,
          manualPrice: false
        };
      });

      const list = Array.isArray(variants) ? variants : [];
      if (list.length === 1) {
        pricingMode = 'single-piece';
      } else {
        pricingMode = 'per-meter';
      }

      let hasSuit = false;
      let hasStd = false;
      list.forEach(v => {
        const isOut = v.is_in_stock === false || v.stock_quantity === 0;
        const presetMatch = (presets || []).find(pr => pr.size_label === v.size);
        const numVal = parseFloat(v.size) || 0;
        const cutType = presetMatch ? presetMatch.type : (numVal >= 2.8 ? 'suit' : 'standard');
        if (cutType === 'suit') hasSuit = true;
        if (cutType === 'standard') hasStd = true;
        const parsedOverride = (v.price_override !== null && v.price_override !== undefined) ? parseFloat(v.price_override) : null;
        const bpNum = parseFloat(basePrice);
        const matchesExactBase = pricingMode === 'single-piece' && parsedOverride !== null && !isNaN(bpNum) && Math.abs(parsedOverride - bpNum) < 0.01;
        sizesState[v.size] = {
          status: isOut ? 'out-of-stock' : 'in-stock',
          type: cutType,
          variant_id: v.id,
          price_override: parsedOverride,
          manualPrice: parsedOverride !== null && !matchesExactBase
        };
      });

      mode = (hasSuit && !hasStd) ? 'suit' : ((hasSuit && hasStd) ? 'all' : 'standard');
      render();
    }

    function buildVariantRows(productId, slugPrefix, stockQty = 25) {
      const selectedKeys = Object.keys(sizesState).filter(k => sizesState[k].status !== 'unselected');
      const bp = getBasePrice();
      if (selectedKeys.length > 0) {
        return selectedKeys.map(size => {
          const isInStock = sizesState[size].status === 'in-stock';
          let priceOverride = sizesState[size].price_override ?? null;
          if (selectedKeys.length === 1 && (priceOverride === null || priceOverride === undefined || isNaN(parseFloat(priceOverride)))) {
            const calc = calcPrice(bp, size);
            priceOverride = calc !== '' ? calc : (isNaN(bp) ? null : bp);
          }
          return {
            product_id: productId,
            size,
            stock_quantity: isInStock ? (parseInt(stockQty, 10) || 25) : 0,
            is_in_stock: isInStock,
            price_override: priceOverride,
            sku: `CC-${String(slugPrefix || 'ITEM').substring(0, 10).toUpperCase()}-${size}`
          };
        });
      }
      return ['1.2M', '1.6M', '2.0M', '2.5M', '3.0M'].map(size => ({
        product_id: productId,
        size,
        stock_quantity: parseInt(stockQty, 10) || 25,
        is_in_stock: true,
        sku: `CC-${String(slugPrefix || 'ITEM').substring(0, 10).toUpperCase()}-${size}`
      }));
    }

    render();

    return {
      applyPresets,
      loadFromVariants,
      setPricingMode,
      getPricingMode: () => pricingMode,
      setMode: (nextMode) => { mode = nextMode; render(); notify(); },
      handleCategoryName: (catName) => {
        const lower = String(catName || '').toLowerCase();
        if (lower.includes('pant') || lower.includes('trouser')) {
          mode = 'pant';
        } else if (lower.includes('suit') || lower.includes('blazer')) {
          mode = 'suit';
        } else {
          mode = 'standard';
        }
        if (pricingMode === 'per-meter' && !userCustomized) {
          PANT_LABELS.forEach(lbl => {
            pantLabelSet.add(lbl);
            if (!sizesState[lbl]) {
              sizesState[lbl] = {
                status: 'unselected',
                type: 'pant',
                types: ['pant'],
                price_override: null,
                manualPrice: false
              };
            } else {
              registerType(sizesState[lbl], 'pant');
            }
          });
          Object.keys(sizesState).forEach(label => {
            const item = sizesState[label];
            if (mode === 'pant') {
              item.status = pantLabelSet.has(label) ? 'in-stock' : 'unselected';
            } else if (item.type === 'standard' || item.type === 'suit' || item.type === 'pant') {
              item.status = hasType(item, mode) ? 'in-stock' : 'unselected';
            }
          });
        }
        render();
        notify();
      },
      clearAllSizes,
      hasActiveSizes: () => Object.keys(sizesState).some(k => sizesState[k].status !== 'unselected'),
      recalculateAll,
      applySnapshot,
      getSnapshot,
      getSingleSizeSummary: () => window.getSingleSizeSummary(sizesState, getBasePrice(), pricingMode),
      buildVariantRows
    };
  };

  window.createGalleryController = function(config) {
    const rootEl = document.getElementById(config.containerId);
    let files = Array.isArray(config.initialFiles) ? [...config.initialFiles] : [];
    const uid = config.containerId;

    function render() {
      if (!rootEl) return;
      rootEl.innerHTML = `
        <div class="drop-zone js-gal-drop" style="padding: 16px 12px;">
          <p style="font-size: 0.78rem; font-weight: 700; color: #333; margin: 0;">Click or Drop Additional Gallery Shots</p>
          <p style="font-size: 0.7rem; color: #777; margin-top: 2px;">PNG, JPG, WEBP (unlimited shots)</p>
        </div>
        <input type="file" id="galInput_${uid}" multiple accept="image/*" style="display:none;">
        <div class="js-gal-badge" style="display:${files.length > 0 ? 'block' : 'none'}; margin-top:8px; font-size:0.75rem; font-weight:800; color:var(--accent-green);">${files.length} gallery image(s) queued</div>
        <div class="gallery-preview-container js-gal-previews" style="margin-top:8px;"></div>
      `;

      const dropEl = rootEl.querySelector('.js-gal-drop');
      const inputEl = rootEl.querySelector(`#galInput_${uid}`);
      const listEl = rootEl.querySelector('.js-gal-previews');

      dropEl.addEventListener('click', () => inputEl.click());
      inputEl.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          Array.from(e.target.files).forEach(f => {
            if (f.type.startsWith('image/')) files.push(f);
          });
          inputEl.value = '';
          render();
        }
      });

      ['dragenter', 'dragover'].forEach(ev => {
        dropEl.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropEl.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach(ev => {
        dropEl.addEventListener(ev, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropEl.classList.remove('dragover');
        });
      });
      dropEl.addEventListener('drop', (e) => {
        const dtFiles = e.dataTransfer && e.dataTransfer.files;
        if (dtFiles && dtFiles.length > 0) {
          Array.from(dtFiles).forEach(f => {
            if (f.type.startsWith('image/')) files.push(f);
          });
          render();
        }
      });

      files.forEach((file, idx) => {
        const card = document.createElement('div');
        card.className = 'gallery-thumb-card';
        const imgUrl = URL.createObjectURL(file);
        card.innerHTML = `
          <span class="gallery-order-badge">#${idx + 1}</span>
          <button type="button" class="gallery-remove-btn">×</button>
          <img src="${imgUrl}" alt="Gallery #${idx + 1}">
        `;
        card.querySelector('.gallery-remove-btn').addEventListener('click', () => {
          files.splice(idx, 1);
          render();
        });
        listEl.appendChild(card);
      });
    }

    render();

    return {
      getFiles: () => [...files],
      setFiles: (nextFiles) => { files = Array.isArray(nextFiles) ? [...nextFiles] : []; render(); }
    };
  };

  // 14. STORE DELIVERY & SHIPPING SETTINGS MANAGEMENT
  window.fetchStoreDeliverySettings = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { delivery_fee: 60, free_shipping_above: 999 };

    try {
      const { data, error } = await client
        .from('store_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error || !data) {
        return { delivery_fee: 60, free_shipping_above: 999 };
      }
      return data;
    } catch(err) {
      console.error('fetchStoreDeliverySettings error:', err);
      return { delivery_fee: 60, free_shipping_above: 999 };
    }
  };

  window.saveStoreDeliverySettings = async function(deliveryFee, freeShippingAbove) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      window.adminToast('Supabase client not connected');
      return { error: 'Not connected' };
    }

    try {
      const fee = parseFloat(deliveryFee) || 0;
      const threshold = parseFloat(freeShippingAbove) || 0;

      // 1. Check for existing settings row (handles any UUID or string ID in database)
      const { data: existing } = await client
        .from('store_settings')
        .select('id')
        .limit(1)
        .maybeSingle();

      let result;
      if (existing && existing.id) {
        result = await client
          .from('store_settings')
          .update({
            delivery_fee: fee,
            free_shipping_above: threshold,
            updated_at: new Date()
          })
          .eq('id', existing.id)
          .select();
      } else {
        result = await client
          .from('store_settings')
          .insert([{
            delivery_fee: fee,
            free_shipping_above: threshold,
            updated_at: new Date()
          }])
          .select();
      }

      if (result.error) {
        console.error('saveStoreDeliverySettings error:', result.error);
        window.adminToast('Error saving delivery charges: ' + result.error.message);
        return { error: result.error };
      }

      window.adminToast(`Delivery Charge set to ₹${fee} (Free above ₹${threshold}) applied store-wide!`);
      return { success: true, data: result.data };
    } catch(err) {
      console.error('saveStoreDeliverySettings exception:', err);
      window.adminToast('Error saving delivery charges: ' + err.message);
      return { error: err };
    }
  };

  window.initDeliverySettingsUI = async function() {
    const feeInput = document.getElementById('settingDeliveryFee');
    const thresholdInput = document.getElementById('settingFreeShippingAbove');
    if (!feeInput && !thresholdInput) return;

    const settings = await window.fetchStoreDeliverySettings();
    if (feeInput && settings.delivery_fee !== undefined) {
      feeInput.value = settings.delivery_fee;
    }
    if (thresholdInput && settings.free_shipping_above !== undefined) {
      thresholdInput.value = settings.free_shipping_above;
    }
  };

  // 8. DYNAMIC CATEGORY MANAGEMENT HELPERS
  window.fetchAdminCategories = async function(includeInactive = true) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { data: [], error: 'Supabase client unavailable' };
    try {
      let query = client.from('categories').select('*').order('display_order', { ascending: true });
      if (!includeInactive) {
        query = query.eq('is_active', true);
      }
      const { data, error } = await query;
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminCategories error:', err);
      return { data: [], error: err };
    }
  };

  window.saveAdminCategory = async function(catData) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: 'Supabase client unavailable' };
    try {
      const isUpdate = Boolean(catData.id);
      let res;
      if (isUpdate) {
        res = await client.from('categories').update({
          name: catData.name,
          slug: catData.slug,
          description: catData.description || null,
          banner_url: catData.banner_url || null,
          image_url: catData.image_url || catData.banner_url || null,
          display_order: parseInt(catData.display_order) || 0,
          is_active: catData.is_active !== false
        }).eq('id', catData.id).select().single();
      } else {
        res = await client.from('categories').insert([{
          name: catData.name,
          slug: catData.slug,
          description: catData.description || null,
          banner_url: catData.banner_url || null,
          image_url: catData.image_url || catData.banner_url || null,
          display_order: parseInt(catData.display_order) || 0,
          is_active: catData.is_active !== false
        }]).select().single();
      }
      return res;
    } catch (err) {
      console.error('saveAdminCategory error:', err);
      return { error: err };
    }
  };

  window.deleteAdminCategory = async function(catId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      // Unlink any products assigned to this category so foreign key doesn't block deletion
      await client.from('products').update({ category_id: null }).eq('category_id', catId);
      return await client.from('categories').delete().eq('id', catId);
    } catch (err) {
      console.error('deleteAdminCategory error:', err);
      return { error: err };
    }
  };

  // 8.5 HERO BANNERS MANAGEMENT ROUTINES
  window.fetchAdminBanners = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { data: [], error: { message: 'Supabase client unavailable' } };
    try {
      const { data, error } = await client
        .from('banners')
        .select('*')
        .order('display_order', { ascending: true });
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminBanners error:', err);
      return { data: [], error: err };
    }
  };

  window.saveAdminBanner = async function(bannerData) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      if (bannerData.id) {
        return await client.from('banners').update({
          title: bannerData.title,
          subtitle: bannerData.subtitle || null,
          badge_text: bannerData.badge_text || null,
          link_url: bannerData.link_url || '#',
          image_url: bannerData.image_url,
          display_order: parseInt(bannerData.display_order) || 0,
          is_active: bannerData.is_active !== false
        }).eq('id', bannerData.id).select().single();
      } else {
        return await client.from('banners').insert([{
          title: bannerData.title,
          subtitle: bannerData.subtitle || null,
          badge_text: bannerData.badge_text || null,
          link_url: bannerData.link_url || '#',
          image_url: bannerData.image_url,
          display_order: parseInt(bannerData.display_order) || 0,
          is_active: bannerData.is_active !== false
        }]).select().single();
      }
    } catch (err) {
      console.error('saveAdminBanner error:', err);
      return { error: err };
    }
  };

  window.deleteAdminBanner = async function(bannerId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      return await client.from('banners').delete().eq('id', bannerId);
    } catch (err) {
      console.error('deleteAdminBanner error:', err);
      return { error: err };
    }
  };

  // 8.6 INSTAGRAM REEL VIDEO MANAGEMENT ROUTINES
  window.parseInstagramReelUrl = function(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    let trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (!/^https?:\/\//i.test(trimmed)) {
      trimmed = 'https://' + trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host !== 'instagram.com' && !host.endsWith('.instagram.com')) {
        return null;
      }
      // Match /reel/CODE, /reels/CODE, /p/CODE, /tv/CODE (with optional username prefix)
      const match = parsed.pathname.match(/(?:^|\/)(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
      if (!match) return null;
      const rawType = match[1].toLowerCase();
      const type = rawType === 'reels' ? 'reel' : rawType;
      const shortcode = match[2];
      const canonicalUrl = `https://www.instagram.com/${type}/${shortcode}/`;
      const embedUrl = `https://www.instagram.com/${type}/${shortcode}/embed/`;
      return {
        type,
        shortcode,
        canonicalUrl,
        embedUrl
      };
    } catch (e) {
      return null;
    }
  };

  window.fetchAdminReels = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { data: [], error: { message: 'Supabase client unavailable' } };
    try {
      let { data, error } = await client
        .from('reel_videos')
        .select('*, categories(id, name, slug), products(id, name, main_image, price, category_id, categories(name))')
        .order('is_active', { ascending: false })
        .order('updated_at', { ascending: false });

      if (error) {
        const fallback = await client
          .from('reel_videos')
          .select('*')
          .order('created_at', { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }
      return { data: data || [], error };
    } catch (err) {
      console.error('fetchAdminReels error:', err);
      return { data: [], error: err };
    }
  };

  window.saveAdminReel = async function(reelData) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      const nowIso = new Date().toISOString();
      const setActive = reelData.is_active !== false;

      if (setActive) {
        let deactivateQuery = client
          .from('reel_videos')
          .update({ is_active: false, updated_at: nowIso })
          .eq('is_active', true);
        if (reelData.id) {
          deactivateQuery = deactivateQuery.neq('id', reelData.id);
        }
        await deactivateQuery;
      }

      const payload = {
        instagram_url: reelData.instagram_url,
        embed_url: reelData.embed_url,
        shortcode: reelData.shortcode || null,
        title: reelData.title || 'CLASSIC COLLECTION',
        button_text: reelData.button_text || 'BUY NOW',
        target_type: reelData.target_type === 'category' ? 'category' : 'product',
        category_id: reelData.target_type === 'category' ? (reelData.category_id || null) : null,
        product_id: reelData.target_type === 'product' ? (reelData.product_id || null) : null,
        is_active: setActive,
        updated_at: nowIso
      };

      if (reelData.id) {
        return await client.from('reel_videos').update(payload).eq('id', reelData.id).select().single();
      } else {
        return await client.from('reel_videos').insert([payload]).select().single();
      }
    } catch (err) {
      console.error('saveAdminReel error:', err);
      return { error: err };
    }
  };

  window.setActiveAdminReel = async function(reelId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      const nowIso = new Date().toISOString();
      await client.from('reel_videos').update({ is_active: false, updated_at: nowIso }).neq('id', reelId);
      return await client.from('reel_videos').update({ is_active: true, updated_at: nowIso }).eq('id', reelId).select().single();
    } catch (err) {
      console.error('setActiveAdminReel error:', err);
      return { error: err };
    }
  };

  window.deleteAdminReel = async function(reelId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      return await client.from('reel_videos').delete().eq('id', reelId);
    } catch (err) {
      console.error('deleteAdminReel error:', err);
      return { error: err };
    }
  };

  // 9. FABRIC CUT LENGTHS (METERS) PRESETS MANAGEMENT HELPERS
  const DEFAULT_SIZE_PRESETS = [
    { type: 'standard', size_label: '1.2M', is_active: true, display_order: 1 },
    { type: 'standard', size_label: '1.4M', is_active: true, display_order: 2 },
    { type: 'standard', size_label: '1.6M', is_active: true, display_order: 3 },
    { type: 'standard', size_label: '1.8M', is_active: true, display_order: 4 },
    { type: 'standard', size_label: '2.0M', is_active: true, display_order: 5 },
    { type: 'standard', size_label: '2.25M', is_active: true, display_order: 6 },
    { type: 'standard', size_label: '2.5M', is_active: true, display_order: 7 },
    { type: 'suit', size_label: '2.8M', is_active: true, display_order: 8 },
    { type: 'suit', size_label: '3.0M', is_active: true, display_order: 9 },
    { type: 'suit', size_label: '3.25M', is_active: true, display_order: 10 },
    { type: 'suit', size_label: '3.5M', is_active: true, display_order: 11 },
    { type: 'suit', size_label: '4.0M', is_active: true, display_order: 12 },
    { type: 'suit', size_label: '5.0M', is_active: true, display_order: 13 },
    { type: 'pant', size_label: '1.2M', is_active: true, display_order: 101 },
    { type: 'pant', size_label: '1.3M', is_active: true, display_order: 102 },
    { type: 'pant', size_label: '1.4M', is_active: true, display_order: 103 },
    { type: 'pant', size_label: '1.5M', is_active: true, display_order: 104 },
    { type: 'pant', size_label: '2.0M', is_active: true, display_order: 105 }
  ];

  // 9B. LINKED PRODUCT COLOR GROUP HELPERS
  window.generateProductGroupId = function(baseName) {
    const clean = String(baseName || 'group')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')
      .substring(0, 28) || 'group';
    return `grp-${clean}-${Date.now().toString(36)}`;
  };

  window.getAdminProductGroups = function(products) {
    const map = {};
    (products || []).forEach(p => {
      if (!p || !p.group_id) return;
      if (!map[p.group_id]) {
        map[p.group_id] = {
          group_id: p.group_id,
          group_name: p.group_name || p.name || 'Color Group',
          cover_image: p.main_image || 'images/logo.jpg',
          count: 0,
          products: []
        };
      }
      map[p.group_id].count += 1;
      map[p.group_id].products.push(p);
      if (!map[p.group_id].group_name && p.group_name) {
        map[p.group_id].group_name = p.group_name;
      }
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  };

  window.linkAdminProductsToGroup = async function(productIds, groupId, groupName) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    const ids = Array.isArray(productIds) ? productIds.filter(Boolean) : [];
    if (ids.length === 0) return { error: { message: 'No products selected.' } };
    try {
      const targetGroupId = (groupId || '').trim() || window.generateProductGroupId(groupName);
      const { data, error } = await client
        .from('products')
        .update({
          group_id: targetGroupId,
          group_name: (groupName || '').trim() || null,
          updated_at: new Date().toISOString()
        })
        .in('id', ids)
        .select('id, name, group_id, group_name');
      return { data, group_id: targetGroupId, error };
    } catch (err) {
      console.error('linkAdminProductsToGroup error:', err);
      return { error: err };
    }
  };

  window.unlinkAdminProductFromGroup = async function(productId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: { message: 'Supabase client unavailable' } };
    try {
      const { data, error } = await client
        .from('products')
        .update({
          group_id: null,
          group_name: null,
          updated_at: new Date().toISOString()
        })
        .eq('id', productId)
        .select('id');
      return { data, error };
    } catch (err) {
      console.error('unlinkAdminProductFromGroup error:', err);
      return { error: err };
    }
  };

  window.fetchAdminSizePresets = async function() {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) {
      return { data: DEFAULT_SIZE_PRESETS.map(p => ({ ...p })), error: null };
    }
    try {
      const { data, error } = await client
        .from('size_presets')
        .select('*')
        .order('display_order', { ascending: true });
      if (!error && data && data.length > 0) {
        const merged = [...data];
        DEFAULT_SIZE_PRESETS.filter(dp => dp.type === 'pant').forEach(dp => {
          const exists = merged.some(m => m.type === 'pant' && m.size_label === dp.size_label);
          if (!exists) merged.push({ ...dp, id: `local-pant-${dp.size_label}` });
        });
        return { data: merged, error: null };
      }
      return { data: DEFAULT_SIZE_PRESETS.map(p => ({ ...p })), error: null };
    } catch (err) {
      console.error('fetchAdminSizePresets error:', err);
      return { data: DEFAULT_SIZE_PRESETS.map(p => ({ ...p })), error: err };
    }
  };

  window.saveAdminSizePreset = async function(type, sizeLabel) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: 'Supabase client unavailable' };
    try {
      return await client.from('size_presets').upsert({
        type: type,
        size_label: sizeLabel.trim().toUpperCase(),
        is_active: true,
        display_order: Date.now() % 1000
      }, { onConflict: 'type,size_label' }).select().single();
    } catch (err) {
      console.error('saveAdminSizePreset error:', err);
      return { error: err };
    }
  };

  window.toggleAdminSizePreset = async function(presetId, isActive) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: 'Supabase client unavailable' };
    try {
      return await client.from('size_presets').update({ is_active: isActive }).eq('id', presetId);
    } catch (err) {
      console.error('toggleAdminSizePreset error:', err);
      return { error: err };
    }
  };

  window.deleteAdminSizePreset = async function(presetId) {
    const client = window.urSbClient || window.adminSupabase || createAdminSupabaseClient();
    if (!client) return { error: 'Supabase client unavailable' };
    try {
      return await client.from('size_presets').delete().eq('id', presetId);
    } catch (err) {
      console.error('deleteAdminSizePreset error:', err);
      return { error: err };
    }
  };

  document.addEventListener('DOMContentLoaded', function() {
    if ("Notification" in window && Notification.permission === "granted") {
      const btn = document.getElementById('pushNotifyBtn');
      if (btn) {
        btn.textContent = 'NOTIFICATIONS ENABLED ';
        btn.style.background = '#2b9348';
      }
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js')
        .then(reg => console.log('Admin SW registered:', reg))
        .catch(err => console.error('Admin SW registration failed:', err));
    }
    window.initDeliverySettingsUI();
  });

  document.addEventListener('adminSupabaseReady', function() {
    window.initDeliverySettingsUI();
  });

})();

