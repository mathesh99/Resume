// Admin Dashboard Controller Application
document.addEventListener("DOMContentLoaded", () => {
  /* ==========================================================================
     ADMIN LOGIN SECURITY GATE
     ========================================================================== */
  const loginWrapper = document.getElementById("admin-login-wrapper");
  const dashboardWrapper = document.getElementById("admin-dashboard-wrapper");
  const loginForm = document.getElementById("login-form");
  const loginUsernameInput = document.getElementById("login-username");
  const loginPasswordInput = document.getElementById("login-password");
  const loginErrorMsg = document.getElementById("login-error-msg");
  const logoutBtn = document.getElementById("logout-btn");

  const checkLoginState = () => {
    const isLoggedIn = sessionStorage.getItem("adminLoggedIn") === "true";
    if (isLoggedIn) {
      if (loginWrapper) loginWrapper.style.display = "none";
      if (dashboardWrapper) dashboardWrapper.style.display = "block";
    } else {
      if (loginWrapper) loginWrapper.style.display = "flex";
      if (dashboardWrapper) dashboardWrapper.style.display = "none";
    }
  };

  // Run initial check
  checkLoginState();

  // Cryptographic hash helper for secure browser verification (hides credentials in codebase)
  async function hashSHA256(str) {
    const msgUint8 = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      
      const username = loginUsernameInput.value.trim();
      const password = loginPasswordInput.value;

      // Hash entered inputs
      const userHash = await hashSHA256(username);
      const passHash = await hashSHA256(password);

      // Check if custom credentials are saved in localStorage
      const savedUser = localStorage.getItem("adminUsername");
      const savedPass = localStorage.getItem("adminPassword");

      let isValid = false;
      if (savedUser || savedPass) {
        // If credentials were changed by user, verify against local browser storage
        const targetUser = savedUser || "Mathesh99";
        const targetPass = savedPass || "123qweASD@#$";
        isValid = (username === targetUser && password === targetPass);
      } else {
        // Default universal fallback check using secure SHA-256 hashes
        const defaultUserHash = "01afc1bc62ee9482318267f9fe66d2dcfec82f761ad78da6986efe426fe26542";
        const defaultPassHash = "76eb90f7d7f1b9a6b05c73f7a0702c259c189031e6e69c409bfd7111d659a755";
        isValid = (userHash === defaultUserHash && passHash === defaultPassHash);
      }

      if (isValid) {
        sessionStorage.setItem("adminLoggedIn", "true");
        loginErrorMsg.style.display = "none";
        
        // Lock open transition
        const lockIcon = document.getElementById("login-lock-icon");
        if (lockIcon) {
          lockIcon.className = "fa-solid fa-lock-open";
          lockIcon.style.color = "var(--secondary)";
          lockIcon.style.transform = "scale(1.2)";
        }
        
        setTimeout(() => {
          checkLoginState();
        }, 500);
      } else {
        loginErrorMsg.style.display = "block";
        loginPasswordInput.value = "";
        loginPasswordInput.focus();
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to log out of the admin panel?")) {
        sessionStorage.removeItem("adminLoggedIn");
        window.location.reload();
      }
    });
  }

  // Universal password visibility toggles
  document.querySelectorAll(".toggle-password-visibility").forEach(toggle => {
    toggle.addEventListener("click", () => {
      const targetId = toggle.getAttribute("data-target");
      const targetInput = document.getElementById(targetId);
      if (targetInput) {
        if (targetInput.type === "password") {
          targetInput.type = "text";
          toggle.classList.remove("fa-eye");
          toggle.classList.add("fa-eye-slash");
        } else {
          targetInput.type = "password";
          toggle.classList.remove("fa-eye-slash");
          toggle.classList.add("fa-eye");
        }
      }
    });
  });

  // Read dataset checking localStorage vs resume-data.js
  let data = window.resumeData;
  const localResumeData = localStorage.getItem("customResumeData");
  if (localResumeData) {
    try {
      const parsedLocal = JSON.parse(localResumeData);
      if (parsedLocal && parsedLocal.personal) {
        delete parsedLocal.personal.maritalStatus;
        if (!Array.isArray(parsedLocal.personal.customDetails)) {
          parsedLocal.personal.customDetails = [];
        }
      }
      const remoteTime = window.resumeData?.updatedAt || 0;
      const localTime = parsedLocal?.updatedAt || 0;
      // If resume-data.js from code/remote is newer than local browser storage, adopt remote
      if (remoteTime && remoteTime >= localTime) {
        data = window.resumeData;
        localStorage.setItem("customResumeData", JSON.stringify(data));
      } else {
        data = parsedLocal;
      }
    } catch (e) {
      console.error("Failed to parse custom resume data from localStorage, using default.", e);
    }
  }

  if (!data) {
    showStatus("Failed to load resume database!", "error");
    return;
  }

  /* ==========================================================================
     THEME INITIALIZATION & CONTROL
     ========================================================================== */
  const themeToggle = document.getElementById("theme-toggle");
  const currentTheme = localStorage.getItem("theme") || "light";
  
  // Apply initial theme
  document.documentElement.setAttribute("data-theme", currentTheme);
  
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      let theme = document.documentElement.getAttribute("data-theme");
      let targetTheme = theme === "dark" ? "light" : "dark";
      
      document.documentElement.setAttribute("data-theme", targetTheme);
      localStorage.setItem("theme", targetTheme);
    });
  }

  /* ==========================================================================
     PROFILE PICTURE FILE UPLOAD & CROP (Cropper.js)
     ========================================================================== */
  const profileImgFile = document.getElementById("p-img-file");
  const profileImgUrl = document.getElementById("p-img-url");
  const profileImgStatus = document.querySelector(".img-status-msg");

  const cropperModal = document.getElementById("cropper-modal");
  const cropperSourceImg = document.getElementById("cropper-source-img");
  const cropperCancelBtn = document.getElementById("cropper-cancel-btn");
  const cropperSaveBtn = document.getElementById("cropper-save-btn");
  let cropperInstance = null;

  if (profileImgFile) {
    profileImgFile.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Allow only images
      if (!file.type.startsWith("image/")) {
        alert("Please select a valid image file.");
        profileImgFile.value = "";
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        // Load image into crop source
        cropperSourceImg.src = event.target.result;
        cropperModal.style.display = "flex";

        // Initialize Cropper.js with 1:1 circle ratio
        if (cropperInstance) {
          cropperInstance.destroy();
        }

        cropperInstance = new Cropper(cropperSourceImg, {
          aspectRatio: 1,
          viewMode: 1,
          dragMode: 'move',
          autoCropArea: 0.9,
          restore: false,
          guides: true,
          center: true,
          highlight: false,
          cropBoxMovable: true,
          cropBoxResizable: true,
          toggleDragModeOnDblclick: false
        });
      };
      
      reader.onerror = () => {
        alert("Failed to read image file.");
      };

      reader.readAsDataURL(file);
    });
  }

  if (cropperCancelBtn) {
    cropperCancelBtn.addEventListener("click", () => {
      cropperModal.style.display = "none";
      if (cropperInstance) {
        cropperInstance.destroy();
        cropperInstance = null;
      }
      profileImgFile.value = "";
    });
  }

  if (cropperSaveBtn) {
    cropperSaveBtn.addEventListener("click", () => {
      if (!cropperInstance) return;

      profileImgStatus.textContent = "Processing crop...";
      profileImgStatus.style.color = "var(--primary)";

      // Get 300x300 canvas representation (fits standard avatar size with high optimization)
      const canvas = cropperInstance.getCroppedCanvas({
        width: 300,
        height: 300,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high'
      });

      // Convert to Base64 JPEG at 85% quality
      const croppedBase64 = canvas.toDataURL("image/jpeg", 0.85);
      profileImgUrl.value = croppedBase64;
      
      // Calculate sizes in KB
      const sizeBytes = Math.round((croppedBase64.length - 22) * 3 / 4);
      profileImgStatus.textContent = `Cropped & Saved (${(sizeBytes / 1024).toFixed(1)} KB)`;
      profileImgStatus.style.color = "var(--secondary)";

      // Hide modal & cleanup
      cropperModal.style.display = "none";
      cropperInstance.destroy();
      cropperInstance = null;
      profileImgFile.value = "";
    });
  }

  /* ==========================================================================
     RESUME PDF FILE UPLOAD
     ========================================================================== */
  const resumePdfFile = document.getElementById("p-resume-file");
  const resumePdfUrl = document.getElementById("p-resume-url");
  const resumePdfStatus = document.querySelector(".resume-status-msg");

  if (resumePdfFile) {
    resumePdfFile.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (file.type !== "application/pdf") {
        alert("Please select a valid PDF document.");
        resumePdfFile.value = "";
        return;
      }

      if (file.size > 3 * 1024 * 1024) { // 3MB Limit
        alert("File is too large! Please upload a PDF smaller than 3MB.");
        resumePdfFile.value = "";
        return;
      }

      const reader = new FileReader();
      resumePdfStatus.textContent = "Encoding PDF...";
      resumePdfStatus.style.color = "var(--primary)";

      reader.onload = (event) => {
        resumePdfUrl.value = event.target.result;
        resumePdfStatus.textContent = `Encoded successfully (${(file.size / 1024).toFixed(1)} KB)`;
        resumePdfStatus.style.color = "var(--secondary)";
      };

      reader.onerror = () => {
        resumePdfStatus.textContent = "Error encoding PDF.";
        resumePdfStatus.style.color = "#ef4444";
      };

      reader.readAsDataURL(file);
    });
  }

  /* ==========================================================================
     MOBILE HEADER ACTIONS DRAWER
     ========================================================================== */
  const adminMenuToggle = document.getElementById("admin-menu-toggle");
  const adminSecondaryActions = document.getElementById("admin-secondary-actions");

  if (adminMenuToggle && adminSecondaryActions) {
    adminMenuToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = adminSecondaryActions.classList.toggle("open");
      adminMenuToggle.setAttribute("aria-expanded", String(isOpen));
      const icon = adminMenuToggle.querySelector("i");
      if (icon) {
        icon.className = isOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars";
      }
    });

    adminSecondaryActions.querySelectorAll("a, button").forEach(actionEl => {
      actionEl.addEventListener("click", () => {
        adminSecondaryActions.classList.remove("open");
        adminMenuToggle.setAttribute("aria-expanded", "false");
        const icon = adminMenuToggle.querySelector("i");
        if (icon) icon.className = "fa-solid fa-bars";
      });
    });

    document.addEventListener("click", (e) => {
      if (
        adminSecondaryActions.classList.contains("open") &&
        !adminSecondaryActions.contains(e.target) &&
        !adminMenuToggle.contains(e.target)
      ) {
        adminSecondaryActions.classList.remove("open");
        adminMenuToggle.setAttribute("aria-expanded", "false");
        const icon = adminMenuToggle.querySelector("i");
        if (icon) icon.className = "fa-solid fa-bars";
      }
    });
  }

  /* ==========================================================================
     TAB PANEL SWITCHER
     ========================================================================== */
  const tabButtons = document.querySelectorAll(".admin-tab-btn");
  const panels = document.querySelectorAll(".admin-panel");

  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      // Deactivate active selectors
      tabButtons.forEach(b => b.classList.remove("active"));
      panels.forEach(p => p.classList.remove("active"));

      // Activate current selector
      btn.classList.add("active");
      const targetId = btn.getAttribute("data-target");
      document.getElementById(targetId).classList.add("active");

      // Keep active tab pill centered in horizontal scroll strip on mobile
      if (window.innerWidth <= 968) {
        btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    });
  });

  /* ==========================================================================
     POPULATE PERSONAL INFO PANEL
     ========================================================================== */
  const createCustomDetailRow = (label = "", value = "") => {
    const row = document.createElement("div");
    row.className = "custom-detail-row";
    row.innerHTML = `
      <input type="text" class="form-input custom-detail-label-input" value="${(label || '').replace(/"/g, '&quot;')}" placeholder="Field Label (e.g. Languages)">
      <input type="text" class="form-input custom-detail-value-input" value="${(value || '').replace(/"/g, '&quot;')}" placeholder="Field Value (e.g. English, Hindi)">
      <button type="button" class="btn-icon btn-remove-detail" title="Remove Field"><i class="fa-solid fa-trash-can" style="color:#ef4444;"></i></button>
    `;
    row.querySelector(".btn-remove-detail").addEventListener("click", () => {
      row.remove();
    });
    return row;
  };

  const populatePersonalForm = () => {
    document.getElementById("p-name").value = data.personal.name || "";
    document.getElementById("p-title").value = data.personal.title || "";
    document.getElementById("p-img-url").value = data.personal.profileImage || "";
    document.getElementById("p-resume-url").value = data.personal.resumePdf || "";
    document.getElementById("p-subtitle").value = data.personal.subtitle || "";
    document.getElementById("p-availability").value = data.personal.availability || "";
    document.getElementById("p-about").value = data.personal.about || "";
    document.getElementById("p-email").value = data.personal.email || "";
    document.getElementById("p-phone").value = data.personal.phone || "";
    document.getElementById("p-location").value = data.personal.location || "";
    document.getElementById("p-dob").value = data.personal.birthDate || "";
    document.getElementById("p-nationality").value = data.personal.nationality || "";
    document.getElementById("p-website").value = data.personal.website || "";
    document.getElementById("p-linkedin").value = data.personal.linkedin || "";
    document.getElementById("p-github").value = data.personal.github || "";

    const customContainer = document.getElementById("custom-details-container");
    if (customContainer) {
      customContainer.innerHTML = "";
      const customList = data.personal.customDetails || [];
      customList.forEach(item => {
        customContainer.appendChild(createCustomDetailRow(item.label, item.value));
      });
    }
  };

  const addCustomDetailBtn = document.getElementById("add-custom-detail-btn");
  if (addCustomDetailBtn) {
    addCustomDetailBtn.addEventListener("click", () => {
      const customContainer = document.getElementById("custom-details-container");
      if (customContainer) {
        customContainer.appendChild(createCustomDetailRow());
      }
    });
  }

  /* ==========================================================================
     DYNAMIC WORK EXPERIENCE MANAGER
     ========================================================================== */
  const expContainer = document.getElementById("experience-list-container");
  const addExpBtn = document.getElementById("add-experience-btn");

  const createBulletRow = (bulletText = "") => {
    const row = document.createElement("div");
    row.className = "bullet-editor-row";
    row.innerHTML = `
      <input type="text" class="form-input exp-bullet" value="${bulletText.replace(/"/g, '&quot;')}" placeholder="Achievement or job duty bullet point">
      <button type="button" class="btn-icon btn-remove-bullet" title="Remove Bullet"><i class="fa-solid fa-trash-can" style="color:#ef4444;"></i></button>
    `;
    
    row.querySelector(".btn-remove-bullet").addEventListener("click", () => {
      row.remove();
    });
    return row;
  };

  const addExperienceItem = (exp = {}) => {
    const item = document.createElement("div");
    item.className = "list-editor-item";
    item.innerHTML = `
      <button type="button" class="btn-delete remove-item-btn" title="Remove Role"><i class="fa-solid fa-trash-can"></i></button>
      <div class="list-item-header">Employment / Role</div>
      
      <div class="admin-form-row">
        <div class="form-group">
          <label>Job Title / Role</label>
          <input type="text" class="form-input exp-role" value="${exp.role || ''}" placeholder="e.g. Developer (Intern)" required>
        </div>
        <div class="form-group">
          <label>Company / Organization</label>
          <input type="text" class="form-input exp-company" value="${exp.company || ''}" placeholder="e.g. Future One World" required>
        </div>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Duration Timeline</label>
          <input type="text" class="form-input exp-duration" value="${exp.duration || ''}" placeholder="e.g. Feb 02, 2026 - May 02, 2026" required>
        </div>
        <div class="form-group">
          <label>Location</label>
          <input type="text" class="form-input exp-location" value="${exp.location || ''}" placeholder="e.g. Mumbai, India (Remote)" required>
        </div>
      </div>

      <div class="form-group">
        <label>Technologies Used (Comma separated)</label>
        <input type="text" class="form-input exp-tech" value="${exp.techStack ? exp.techStack.join(', ') : ''}" placeholder="e.g. React.js, Node.js, MySQL" required>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Certificate Link / URL (Optional)</label>
          <input type="text" class="form-input exp-cert-url" value="${exp.certificate || ''}" placeholder="e.g. https://drive.google.com/... (Recommended)">
        </div>
        <div class="form-group">
          <label>Or Upload Certificate (2MB Limit)</label>
          <input type="file" class="form-input exp-cert-file" accept="image/*,application/pdf">
          <span class="admin-input-help cert-status-msg" style="color:var(--secondary); display:block; margin-top:5px;"></span>
        </div>
      </div>

      <div class="form-group">
        <div class="admin-sublabel-row">
          <label>Key Achievements &amp; Duties</label>
          <button type="button" class="btn btn-secondary btn-add-bullet admin-mini-btn"><i class="fa-solid fa-plus"></i> Add Bullet</button>
        </div>
        <div class="bullets-editor exp-bullets-container">
          <!-- Bullet points rows appended here -->
        </div>
      </div>
    `;

    const bulletsContainer = item.querySelector(".exp-bullets-container");
    
    // Populate bullet lines
    if (exp.bullets && exp.bullets.length > 0) {
      exp.bullets.forEach(bullet => {
        bulletsContainer.appendChild(createBulletRow(bullet));
      });
    } else {
      bulletsContainer.appendChild(createBulletRow());
    }

    // Bind file upload to base64 encoding
    const certFileInput = item.querySelector(".exp-cert-file");
    const certUrlInput = item.querySelector(".exp-cert-url");
    const certStatusMsg = item.querySelector(".cert-status-msg");

    if (certFileInput) {
      certFileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
          alert("File is too large! Please upload a file smaller than 2MB to keep the resume optimized.");
          certFileInput.value = "";
          return;
        }

        const reader = new FileReader();
        certStatusMsg.textContent = "Encoding file...";
        certStatusMsg.style.color = "var(--primary)";

        reader.onload = (event) => {
          certUrlInput.value = event.target.result;
          certStatusMsg.textContent = `Uploaded & Encoded (${(file.size / 1024).toFixed(1)} KB)`;
          certStatusMsg.style.color = "var(--secondary)";
        };

        reader.onerror = () => {
          certStatusMsg.textContent = "Error encoding file.";
          certStatusMsg.style.color = "#ef4444";
        };

        reader.readAsDataURL(file);
      });
    }

    // Bind bullet addition action
    item.querySelector(".btn-add-bullet").addEventListener("click", () => {
      bulletsContainer.appendChild(createBulletRow());
    });

    // Bind item deletion action
    item.querySelector(".remove-item-btn").addEventListener("click", () => {
      if (confirm("Are you sure you want to remove this work experience?")) {
        item.remove();
      }
    });

    expContainer.appendChild(item);
  };

  addExpBtn.addEventListener("click", () => addExperienceItem());

  /* ==========================================================================
     DYNAMIC EDUCATION MANAGER
     ========================================================================== */
  const eduContainer = document.getElementById("education-list-container");
  const addEduBtn = document.getElementById("add-education-btn");

  // Compress large uploaded marksheet images cleanly so multiple semesters stay within localStorage & GitHub limits
  const compressMarksheetImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file."));
      reader.onload = (ev) => {
        const rawUrl = ev.target.result;
        if (file.size <= 300 * 1024 || file.type === "image/svg+xml") {
          resolve(rawUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(rawUrl);
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressedUrl = canvas.toDataURL("image/jpeg", 0.85);
          resolve(compressedUrl.length < rawUrl.length ? compressedUrl : rawUrl);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const createSemesterRow = (semName = "", gpaValue = "", marksheet = "") => {
    const row = document.createElement("div");
    row.className = "bullet-editor-row semester-row-item";
    const initialMarksheet = (marksheet || "").trim();
    const isUrlValue = initialMarksheet && !initialMarksheet.startsWith("data:");
    row.innerHTML = `
      <input type="text" class="form-input sem-name-input" value="${semName.replace(/"/g, '&quot;')}" placeholder="e.g. Semester 1" required>
      <input type="text" class="form-input sem-gpa-input" value="${gpaValue.replace(/"/g, '&quot;')}" placeholder="GPA e.g. 8.29" required>
      <button type="button" class="btn-icon btn-remove-semester" title="Remove Semester"><i class="fa-solid fa-trash-can" style="color:#ef4444;"></i></button>
      <div class="sem-marksheet-controls">
        <input type="hidden" class="sem-marksheet-value">
        <label class="btn btn-secondary admin-mini-btn sem-upload-btn" title="Upload marksheet image (PNG/JPG)">
          <i class="fa-solid fa-image"></i>
          <span class="sem-upload-label">${initialMarksheet ? "Change Marksheet" : "Upload Marksheet"}</span>
          <input type="file" class="sem-marksheet-file" accept="image/*" hidden>
        </label>
        <input type="text" class="form-input sem-marksheet-url" placeholder="or paste marksheet image URL (optional)">
        <div class="sem-marksheet-status" style="display: ${initialMarksheet ? "flex" : "none"};">
          <img class="sem-marksheet-thumb" alt="Marksheet thumbnail">
          <span class="sem-marksheet-status-text"></span>
          <button type="button" class="btn-icon btn-clear-marksheet" title="Remove Marksheet">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>
    `;

    const valInput = row.querySelector(".sem-marksheet-value");
    const fileInput = row.querySelector(".sem-marksheet-file");
    const urlInput = row.querySelector(".sem-marksheet-url");
    const uploadLabel = row.querySelector(".sem-upload-label");
    const statusWrap = row.querySelector(".sem-marksheet-status");
    const thumbImg = row.querySelector(".sem-marksheet-thumb");
    const statusText = row.querySelector(".sem-marksheet-status-text");
    const clearBtn = row.querySelector(".btn-clear-marksheet");

    const setMarksheetState = (src, message) => {
      valInput.value = src || "";
      if (src) {
        thumbImg.src = src;
        thumbImg.style.display = "block";
        statusText.textContent = message || (src.startsWith("data:") ? "Marksheet attached" : "Image URL linked");
        statusText.style.color = "var(--secondary)";
        statusWrap.style.display = "flex";
        uploadLabel.textContent = "Change Marksheet";
      } else {
        thumbImg.removeAttribute("src");
        thumbImg.style.display = "none";
        statusText.textContent = "";
        statusWrap.style.display = "none";
        uploadLabel.textContent = "Upload Marksheet";
      }
    };

    if (initialMarksheet) {
      if (isUrlValue) urlInput.value = initialMarksheet;
      setMarksheetState(initialMarksheet, initialMarksheet.startsWith("data:") ? "Marksheet attached" : "Image URL linked");
    }

    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        alert("Please select an image file (JPG, PNG, WebP) for your marksheet.");
        fileInput.value = "";
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        alert("Image is too large (over 10MB). Please choose a smaller image.");
        fileInput.value = "";
        return;
      }

      thumbImg.style.display = "none";
      statusWrap.style.display = "flex";
      statusText.textContent = "Optimizing image...";
      statusText.style.color = "var(--primary)";

      try {
        const dataUrl = await compressMarksheetImage(file);
        const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
        urlInput.value = "";
        setMarksheetState(dataUrl, `Ready (${approxKb} KB)`);
      } catch {
        thumbImg.style.display = "none";
        statusText.textContent = "Error reading image.";
        statusText.style.color = "#ef4444";
      }
    });

    urlInput.addEventListener("input", () => {
      const url = urlInput.value.trim();
      fileInput.value = "";
      if (url) {
        setMarksheetState(url, "Image URL linked");
      } else if (!valInput.value.startsWith("data:")) {
        setMarksheetState("");
      }
    });

    clearBtn.addEventListener("click", () => {
      fileInput.value = "";
      urlInput.value = "";
      setMarksheetState("");
    });

    row.querySelector(".btn-remove-semester").addEventListener("click", () => {
      row.remove();
    });
    return row;
  };

  const addEducationItem = (edu = {}) => {
    const item = document.createElement("div");
    item.className = "list-editor-item";
    item.innerHTML = `
      <button type="button" class="btn-delete remove-item-btn" title="Remove Education"><i class="fa-solid fa-trash-can"></i></button>
      <div class="list-item-header">Academic Record</div>
      
      <div class="admin-form-row">
        <div class="form-group">
          <label>Degree / Certificate</label>
          <input type="text" class="form-input edu-degree" value="${edu.degree || ''}" placeholder="e.g. B.E. in Artificial Intelligence" required>
        </div>
        <div class="form-group">
          <label>Institution Name</label>
          <input type="text" class="form-input edu-institution" value="${edu.institution || ''}" placeholder="e.g. Thadomal Shahani College" required>
        </div>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Years / Duration (e.g. '2022 - 2026')</label>
          <input type="text" class="form-input edu-duration" value="${edu.duration || ''}" placeholder="e.g. 2022 - 2026" required>
        </div>
        <div class="form-group">
          <label>Status (e.g. 'Ongoing' or 'Completed')</label>
          <input type="text" class="form-input edu-status" value="${edu.status || 'Completed'}" placeholder="e.g. Ongoing or Completed" required>
        </div>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Location</label>
          <input type="text" class="form-input edu-location" value="${edu.location || ''}" placeholder="e.g. Mumbai, India" required>
        </div>
        <div class="form-group">
          <label>Grades / GPA / Percentage</label>
          <input type="text" class="form-input edu-grade" value="${edu.grade || ''}" placeholder="e.g. CGPA: 8.29 or Percentage: 84.40%" required>
        </div>
      </div>

      <div class="form-group">
        <div class="admin-sublabel-row">
          <label>Semester Pointers / GPAs (Optional)</label>
          <button type="button" class="btn btn-secondary btn-add-semester admin-mini-btn"><i class="fa-solid fa-plus"></i> Add Semester</button>
        </div>
        <div class="bullets-editor edu-semesters-container" style="gap: 10px; margin-top: 6px;">
          <!-- Semester entries -->
        </div>
      </div>

      <div class="form-group">
        <div class="admin-sublabel-row">
          <label>Honors &amp; Highlights</label>
          <button type="button" class="btn btn-secondary btn-add-bullet admin-mini-btn"><i class="fa-solid fa-plus"></i> Add Bullet</button>
        </div>
        <div class="bullets-editor edu-bullets-container">
          <!-- Bullet lines -->
        </div>
      </div>
    `;

    const bulletsContainer = item.querySelector(".edu-bullets-container");
    const semestersContainer = item.querySelector(".edu-semesters-container");
    
    // Populate bullets
    if (edu.achievements && edu.achievements.length > 0) {
      edu.achievements.forEach(bullet => {
        bulletsContainer.appendChild(createBulletRow(bullet));
      });
    } else {
      bulletsContainer.appendChild(createBulletRow());
    }

    // Populate semesters
    if (edu.semesters && edu.semesters.length > 0) {
      edu.semesters.forEach(sem => {
        semestersContainer.appendChild(createSemesterRow(sem.name, sem.gpa, sem.marksheet || ""));
      });
    }

    item.querySelector(".btn-add-semester").addEventListener("click", () => {
      semestersContainer.appendChild(createSemesterRow());
    });

    item.querySelector(".btn-add-bullet").addEventListener("click", () => {
      bulletsContainer.appendChild(createBulletRow());
    });

    item.querySelector(".remove-item-btn").addEventListener("click", () => {
      if (confirm("Are you sure you want to remove this academic entry?")) {
        item.remove();
      }
    });

    eduContainer.appendChild(item);
  };

  addEduBtn.addEventListener("click", () => addEducationItem());

  /* ==========================================================================
     SHARED REORDER HELPERS (UP/DOWN ARROWS + DRAG-AND-DROP HANDLES)
     ========================================================================== */
  const refreshOrderControls = (container, selector, controlScopeSelector = "") => {
    if (!container) return;
    const items = Array.from(container.querySelectorAll(`:scope > ${selector}`));
    items.forEach((el, idx) => {
      const scope = controlScopeSelector ? el.querySelector(controlScopeSelector) : el;
      if (!scope) return;
      const badge = scope.querySelector(".order-index-badge");
      if (badge) badge.textContent = `#${idx + 1}`;
      const upBtn = scope.querySelector(".btn-move-up");
      const downBtn = scope.querySelector(".btn-move-down");
      if (upBtn) upBtn.disabled = idx === 0;
      if (downBtn) downBtn.disabled = idx === items.length - 1;
    });
  };

  let activeDraggedItem = null;
  const setupReorderableItem = (item, container, selector, handleSelector, controlScopeSelector = "") => {
    const scope = controlScopeSelector ? item.querySelector(controlScopeSelector) : item;
    if (!scope) return;

    const upBtn = scope.querySelector(".btn-move-up");
    const downBtn = scope.querySelector(".btn-move-down");

    const moveItem = (direction) => {
      const sibling = direction < 0 ? item.previousElementSibling : item.nextElementSibling;
      if (!sibling) return;
      container.insertBefore(direction < 0 ? item : sibling, direction < 0 ? sibling : item);
      refreshOrderControls(container, selector, controlScopeSelector);
      item.classList.remove("reorder-flash");
      void item.offsetWidth;
      item.classList.add("reorder-flash");
    };

    if (upBtn) upBtn.addEventListener("click", () => moveItem(-1));
    if (downBtn) downBtn.addEventListener("click", () => moveItem(1));

    const handle = scope.querySelector(handleSelector);
    if (handle) {
      handle.addEventListener("pointerdown", () => { item.draggable = true; });
      handle.addEventListener("pointerup", () => { item.draggable = false; });
    }

    item.addEventListener("dragstart", (e) => {
      if (activeDraggedItem && activeDraggedItem !== item) return;
      activeDraggedItem = item;
      item.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", "");
      }
      e.stopPropagation();
    });

    item.addEventListener("dragend", (e) => {
      item.draggable = false;
      item.classList.remove("is-dragging");
      if (activeDraggedItem === item) {
        activeDraggedItem = null;
        refreshOrderControls(container, selector, controlScopeSelector);
      }
      e.stopPropagation();
    });

    item.addEventListener("dragover", (e) => {
      if (!activeDraggedItem || activeDraggedItem === item || activeDraggedItem.parentElement !== container) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = item.getBoundingClientRect();
      const after = e.clientY > rect.top + rect.height / 2;
      container.insertBefore(activeDraggedItem, after ? item.nextElementSibling : item);
    });
  };

  /* ==========================================================================
     DYNAMIC SKILLS LIST MANAGER
     ========================================================================== */
  const skillsContainer = document.getElementById("skills-list-container");
  const addSkillCategoryBtn = document.getElementById("add-skill-category-btn");

  const createSkillItemRow = (itemsList, skillName = "", level = 80) => {
    const row = document.createElement("div");
    row.className = "bullet-editor-row skill-row-item";
    const escapedName = String(skillName || "").replace(/"/g, "&quot;");
    row.innerHTML = `
      <span class="drag-handle row-drag-handle" title="Drag to reorder skill"><i class="fa-solid fa-grip-vertical"></i></span>
      <input type="text" class="form-input skill-name-input" value="${escapedName}" placeholder="Skill name" required>
      <input type="range" class="skill-range-input" min="0" max="100" value="${level}">
      <span class="skill-percent-display">${level}%</span>
      <div class="skill-row-actions">
        <button type="button" class="btn-icon btn-move-up" title="Move Skill Up"><i class="fa-solid fa-arrow-up"></i></button>
        <button type="button" class="btn-icon btn-move-down" title="Move Skill Down"><i class="fa-solid fa-arrow-down"></i></button>
        <button type="button" class="btn-icon btn-remove-skill" title="Remove Skill"><i class="fa-solid fa-trash-can" style="color:#ef4444;"></i></button>
      </div>
    `;

    const range = row.querySelector(".skill-range-input");
    const display = row.querySelector(".skill-percent-display");
    range.addEventListener("input", (e) => {
      display.textContent = `${e.target.value}%`;
    });

    row.querySelector(".btn-remove-skill").addEventListener("click", () => {
      row.remove();
      refreshOrderControls(itemsList, ".skill-row-item");
    });

    setupReorderableItem(row, itemsList, ".skill-row-item", ".row-drag-handle");
    return row;
  };

  const addSkillCategoryPanel = (cat = {}) => {
    const panel = document.createElement("div");
    panel.className = "list-editor-item skill-category-item";
    const escapedCategory = String(cat.category || "").replace(/"/g, "&quot;");
    panel.innerHTML = `
      <div class="list-item-header skill-category-header reorderable-header">
        <div class="reorder-title-wrap skill-category-title-wrap">
          <span class="drag-handle card-drag-handle" title="Drag to reorder category"><i class="fa-solid fa-grip-vertical"></i></span>
          <span class="order-index-badge">#1</span>
          <input type="text" class="form-input skill-category-name" value="${escapedCategory}" placeholder="Category Title" required>
        </div>
        <div class="reorder-actions-group">
          <button type="button" class="btn-icon btn-move-up" title="Move Category Up"><i class="fa-solid fa-arrow-up"></i></button>
          <button type="button" class="btn-icon btn-move-down" title="Move Category Down"><i class="fa-solid fa-arrow-down"></i></button>
          <button type="button" class="btn btn-secondary btn-add-skill-row admin-mini-btn"><i class="fa-solid fa-plus"></i> Add Skill</button>
          <button type="button" class="btn-delete remove-item-btn inline-delete-btn" title="Remove Category"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>
      <div class="bullets-editor skill-items-list" style="gap:15px; margin-top:10px;">
        <!-- Skill items appended here -->
      </div>
    `;

    const itemsList = panel.querySelector(".skill-items-list");
    if (cat.items && cat.items.length > 0) {
      cat.items.forEach(sk => {
        itemsList.appendChild(createSkillItemRow(itemsList, sk.name, sk.level));
      });
    } else {
      itemsList.appendChild(createSkillItemRow(itemsList));
    }
    refreshOrderControls(itemsList, ".skill-row-item");

    panel.querySelector(".btn-add-skill-row").addEventListener("click", () => {
      itemsList.appendChild(createSkillItemRow(itemsList));
      refreshOrderControls(itemsList, ".skill-row-item");
    });

    panel.querySelector(":scope > .skill-category-header .remove-item-btn").addEventListener("click", () => {
      if (confirm("Are you sure you want to remove this skill category?")) {
        panel.remove();
        refreshOrderControls(skillsContainer, ".skill-category-item", ":scope > .skill-category-header");
      }
    });

    skillsContainer.appendChild(panel);
    setupReorderableItem(panel, skillsContainer, ".skill-category-item", ".card-drag-handle", ":scope > .skill-category-header");
    refreshOrderControls(skillsContainer, ".skill-category-item", ":scope > .skill-category-header");
  };

  if (addSkillCategoryBtn) {
    addSkillCategoryBtn.addEventListener("click", () => addSkillCategoryPanel());
  }

  /* ==========================================================================
     DYNAMIC PROJECTS MANAGER
     ========================================================================== */
  const projectsContainer = document.getElementById("projects-list-container");
  const addProjBtn = document.getElementById("add-project-btn");

  const addProjectItem = (proj = {}) => {
    const item = document.createElement("div");
    item.className = "list-editor-item";
    item.innerHTML = `
      <div class="list-item-header reorderable-header">
        <div class="reorder-title-wrap">
          <span class="drag-handle card-drag-handle" title="Drag to reorder project"><i class="fa-solid fa-grip-vertical"></i></span>
          <span class="reorder-label">Portfolio Project</span>
          <span class="order-index-badge">#1</span>
        </div>
        <div class="reorder-actions-group">
          <button type="button" class="btn-icon btn-move-up" title="Move Project Up"><i class="fa-solid fa-arrow-up"></i></button>
          <button type="button" class="btn-icon btn-move-down" title="Move Project Down"><i class="fa-solid fa-arrow-down"></i></button>
          <button type="button" class="btn-delete remove-item-btn inline-delete-btn" title="Remove Project"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Project Title</label>
          <input type="text" class="form-input proj-title" value="${String(proj.title || '').replace(/"/g, '&quot;')}" placeholder="e.g. Market Trend Predictor" required>
        </div>
        <div class="form-group">
          <label>Category Label</label>
          <input type="text" class="form-input proj-category" value="${String(proj.category || '').replace(/"/g, '&quot;')}" placeholder="e.g. AI & ML or Fullstack" required>
        </div>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>Your Role</label>
          <input type="text" class="form-input proj-role" value="${String(proj.role || '').replace(/"/g, '&quot;')}" placeholder="e.g. Lead Architect" required>
        </div>
        <div class="form-group">
          <label>Visual Accent Gradient / Color</label>
          <input type="text" class="form-input proj-color" value="${String(proj.accentColor || '').replace(/"/g, '&quot;')}" placeholder="e.g. linear-gradient(135deg, #667eea, #764ba2)" required>
        </div>
      </div>

      <div class="form-group">
        <label>Project Description</label>
        <textarea class="form-input proj-description" required>${proj.description || ''}</textarea>
      </div>

      <div class="form-group">
        <label>Technologies Used (Comma separated)</label>
        <input type="text" class="form-input proj-tech" value="${String(proj.techStack ? proj.techStack.join(', ') : '').replace(/"/g, '&quot;')}" placeholder="e.g. Python, RAG, WebRTC" required>
      </div>

      <div class="admin-form-row">
        <div class="form-group">
          <label>GitHub Code Link (Optional)</label>
          <input type="url" class="form-input proj-github" value="${String(proj.githubLink || '').replace(/"/g, '&quot;')}" placeholder="https://github.com/...">
        </div>
        <div class="form-group">
          <label>Live Website Link (Optional)</label>
          <input type="url" class="form-input proj-live" value="${String(proj.liveLink || '').replace(/"/g, '&quot;')}" placeholder="https://...">
        </div>
      </div>
    `;

    item.querySelector(":scope > .reorderable-header .remove-item-btn").addEventListener("click", () => {
      if (confirm("Are you sure you want to remove this project?")) {
        item.remove();
        refreshOrderControls(projectsContainer, ".list-editor-item", ":scope > .reorderable-header");
      }
    });

    projectsContainer.appendChild(item);
    setupReorderableItem(item, projectsContainer, ".list-editor-item", ".card-drag-handle", ":scope > .reorderable-header");
    refreshOrderControls(projectsContainer, ".list-editor-item", ":scope > .reorderable-header");
  };

  addProjBtn.addEventListener("click", () => addProjectItem());

  /* ==========================================================================
     DYNAMIC ACHIEVEMENTS MANAGER
     ========================================================================== */
  const achievementsContainer = document.getElementById("achievements-list-container");
  const addAchBtn = document.getElementById("add-achievement-btn");

  const addAchievementItem = (ach = {}) => {
    const item = document.createElement("div");
    item.className = "list-editor-item";
    item.innerHTML = `
      <button type="button" class="btn-delete remove-item-btn" title="Remove Award"><i class="fa-solid fa-trash-can"></i></button>
      <div class="list-item-header">Award / Distinction</div>

      <div class="form-group">
        <label>Distinction Title</label>
        <input type="text" class="form-input ach-title" value="${ach.title || ''}" placeholder="e.g. Ms. Raju Hari Nain Scholarship" required>
      </div>

      <div class="form-group">
        <label>Description details</label>
        <textarea class="form-input ach-desc" required>${ach.description || ''}</textarea>
      </div>
    `;

    item.querySelector(".remove-item-btn").addEventListener("click", () => {
      if (confirm("Are you sure you want to remove this achievement?")) {
        item.remove();
      }
    });

    achievementsContainer.appendChild(item);
  };

  addAchBtn.addEventListener("click", () => addAchievementItem());

  /* ==========================================================================
     LOAD AND POPULATE ENTIRE DATA ON STARTUP
     ========================================================================== */
  const loadDatabase = () => {
    // 1. Personal fields
    populatePersonalForm();

    // 2. Experience
    expContainer.innerHTML = "";
    if (data.experience && data.experience.length > 0) {
      data.experience.forEach(exp => addExperienceItem(exp));
    }

    // 3. Academics
    eduContainer.innerHTML = "";
    if (data.education && data.education.length > 0) {
      data.education.forEach(edu => addEducationItem(edu));
    }

    // 4. Skills
    skillsContainer.innerHTML = "";
    if (data.skills && data.skills.length > 0) {
      data.skills.forEach(cat => addSkillCategoryPanel(cat));
    }

    // 5. Projects
    projectsContainer.innerHTML = "";
    if (data.projects && data.projects.length > 0) {
      data.projects.forEach(p => addProjectItem(p));
    }

    // 6. Achievements
    achievementsContainer.innerHTML = "";
    if (data.achievements && data.achievements.length > 0) {
      data.achievements.forEach(ach => addAchievementItem(ach));
    }
  };

  // Perform load on startup
  loadDatabase();

  /* ==========================================================================
     FORM SERIALIZATION & OBJECT BUILDER
     ========================================================================== */
  const serializeResumeState = () => {
    const state = {};
    // Guarantee strictly monotonic timestamp even if local clock lags behind remote updatedAt
    state.updatedAt = Math.max(Date.now(), (Number(data?.updatedAt) || 0) + 1);

    // Custom personal details
    const customDetails = [];
    const customContainer = document.getElementById("custom-details-container");
    if (customContainer) {
      customContainer.querySelectorAll(".custom-detail-row").forEach(row => {
        const lbl = row.querySelector(".custom-detail-label-input")?.value.trim() || "";
        const val = row.querySelector(".custom-detail-value-input")?.value.trim() || "";
        if (lbl || val) {
          customDetails.push({ label: lbl, value: val });
        }
      });
    }

    // 1. Personal details
    state.personal = {
      name: document.getElementById("p-name").value.trim(),
      title: document.getElementById("p-title").value.trim(),
      profileImage: document.getElementById("p-img-url").value.trim(),
      resumePdf: document.getElementById("p-resume-url").value.trim(),
      subtitle: document.getElementById("p-subtitle").value.trim(),
      availability: document.getElementById("p-availability").value.trim(),
      email: document.getElementById("p-email").value.trim(),
      phone: document.getElementById("p-phone").value.trim(),
      location: document.getElementById("p-location").value.trim(),
      website: document.getElementById("p-website").value.trim(),
      linkedin: document.getElementById("p-linkedin").value.trim(),
      github: document.getElementById("p-github").value.trim(),
      twitter: data.personal.twitter || "", // Preserve if existing
      about: document.getElementById("p-about").value.trim(),
      birthDate: document.getElementById("p-dob").value.trim(),
      nationality: document.getElementById("p-nationality").value.trim(),
      customDetails: customDetails
    };

    // Validation
    if (!state.personal.name || !state.personal.title) {
      throw new Error("Personal Name and Role Title are required fields.");
    }

    // 2. Experience Lists
    state.experience = [];
    const expItems = expContainer.querySelectorAll(".list-editor-item");
    expItems.forEach(item => {
      const role = item.querySelector(".exp-role").value.trim();
      const company = item.querySelector(".exp-company").value.trim();
      const duration = item.querySelector(".exp-duration").value.trim();
      const location = item.querySelector(".exp-location").value.trim();
      const techVal = item.querySelector(".exp-tech").value.trim();
      const certificate = item.querySelector(".exp-cert-url").value.trim();
      
      const bullets = [];
      item.querySelectorAll(".exp-bullet").forEach(b => {
        const txt = b.value.trim();
        if (txt) bullets.push(txt);
      });

      if (role && company) {
        state.experience.push({
          role,
          company,
          location,
          duration,
          bullets,
          techStack: techVal ? techVal.split(",").map(t => t.trim()).filter(Boolean) : [],
          certificate
        });
      }
    });

    // 3. Education Lists
    state.education = [];
    const eduItems = eduContainer.querySelectorAll(".list-editor-item");
    eduItems.forEach(item => {
      const degree = item.querySelector(".edu-degree").value.trim();
      const institution = item.querySelector(".edu-institution").value.trim();
      const duration = item.querySelector(".edu-duration").value.trim();
      const status = item.querySelector(".edu-status").value.trim();
      const location = item.querySelector(".edu-location").value.trim();
      const grade = item.querySelector(".edu-grade").value.trim();

      const achievements = [];
      item.querySelectorAll(".exp-bullet").forEach(b => {
        const txt = b.value.trim();
        if (txt) achievements.push(txt);
      });

      const semesters = [];
      item.querySelectorAll(".semester-row-item").forEach(semRow => {
        const name = semRow.querySelector(".sem-name-input").value.trim();
        const gpa = semRow.querySelector(".sem-gpa-input").value.trim();
        const marksheet = (semRow.querySelector(".sem-marksheet-value")?.value || "").trim();
        if (name && gpa) {
          semesters.push(marksheet ? { name, gpa, marksheet } : { name, gpa });
        }
      });

      if (degree && institution) {
        state.education.push({
          degree,
          institution,
          location,
          duration,
          status,
          grade,
          achievements,
          semesters
        });
      }
    });

    // 4. Skills Lists
    state.skills = [];
    const skillCats = skillsContainer.querySelectorAll(".skill-category-item");
    skillCats.forEach(catPanel => {
      const category = catPanel.querySelector(".skill-category-name").value.trim();
      const items = [];
      
      catPanel.querySelectorAll(".skill-row-item").forEach(row => {
        const name = row.querySelector(".skill-name-input").value.trim();
        const level = parseInt(row.querySelector(".skill-range-input").value, 10);
        if (name) {
          items.push({ name, level });
        }
      });

      if (category && items.length > 0) {
        state.skills.push({ category, items });
      }
    });

    // 5. Projects Lists
    state.projects = [];
    const projItems = projectsContainer.querySelectorAll(".list-editor-item");
    projItems.forEach(item => {
      const title = item.querySelector(".proj-title").value.trim();
      const category = item.querySelector(".proj-category").value.trim();
      const role = item.querySelector(".proj-role").value.trim();
      const accentColor = item.querySelector(".proj-color").value.trim();
      const description = item.querySelector(".proj-description").value.trim();
      const techVal = item.querySelector(".proj-tech").value.trim();
      const githubLink = item.querySelector(".proj-github").value.trim();
      const liveLink = item.querySelector(".proj-live").value.trim();

      if (title) {
        state.projects.push({
          title,
          description,
          category,
          role,
          techStack: techVal ? techVal.split(",").map(t => t.trim()).filter(Boolean) : [],
          githubLink,
          liveLink,
          accentColor: accentColor || "linear-gradient(135deg, #6366f1 0%, #3b82f6 100%)"
        });
      }
    });

    // 6. Achievements Lists
    state.achievements = [];
    const achItems = achievementsContainer.querySelectorAll(".list-editor-item");
    achItems.forEach(item => {
      const title = item.querySelector(".ach-title").value.trim();
      const description = item.querySelector(".ach-desc").value.trim();

      if (title && description) {
        state.achievements.push({ title, description });
      }
    });

    // Preserve metadata values not exposed directly in forms
    state.interests = data.interests || [];
    state.languages = data.languages || [];
    state.activities = data.activities || [];

    return state;
  };

  /* ==========================================================================
     GLOBAL TRIGGER CONTROLLERS (SAVE, RESET, EXPORT)
     ========================================================================== */

  const buildResumeDataFileContent = (state) => `// Personal Portfolio and Resume Data - Mathesh Nadar
const resumeData = ${JSON.stringify(state, null, 2)};

// Export data for browser inclusion or node context (supporting both ES modules, CommonJS and standard browser global)
window.resumeData = resumeData;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = resumeData;
}
`;

  // Persist directly to disk when served by local Node dev server (server.js)
  const trySaveToLocalServer = async (fileContent) => {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") return false;
    try {
      const res = await fetch("/api/save-resume-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: fileContent })
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  // Save changes locally (browser + local disk when server.js is running)
  const saveLocalBtn = document.getElementById("save-local-btn");
  saveLocalBtn.addEventListener("click", async () => {
    try {
      const state = serializeResumeState();
      localStorage.setItem("customResumeData", JSON.stringify(state));
      // Update running memory database
      data = state;
      window.resumeData = state;

      const fileContent = buildResumeDataFileContent(state);
      const savedToDisk = await trySaveToLocalServer(fileContent);
      if (savedToDisk) {
        showStatus("Changes saved to browser AND written directly to local resume-data.js!", "success");
      } else {
        showStatus("Saved to browser storage! Note: To update resume-data.js on disk automatically, run 'node server.js' (or click Export File / Sync to GitHub).", "success");
      }
    } catch (e) {
      showStatus(e.message || "Failed to save state. Please check form validation.", "error");
    }
  });

  // Export config file download (supports overwriting local resume-data.js directly in Chromium)
  const exportFileBtn = document.getElementById("export-file-btn");
  exportFileBtn.addEventListener("click", async () => {
    try {
      const state = serializeResumeState();
      const fileContent = buildResumeDataFileContent(state);

      if (window.showSaveFilePicker) {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: "resume-data.js",
            types: [{ description: "JavaScript File", accept: { "application/javascript": [".js"] } }]
          });
          const writable = await handle.createWritable();
          await writable.write(fileContent);
          await writable.close();
          showStatus("resume-data.js saved directly to your chosen folder!", "success");
          return;
        } catch (pickerErr) {
          if (pickerErr.name === "AbortError") return;
        }
      }

      const blob = new Blob([fileContent], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "resume-data.js";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showStatus("File generated! Replace resume-data.js in your project folder with this downloaded file.", "success");
    } catch (e) {
      showStatus("Serialization failed! " + e.message, "error");
    }
  });

  // Import file configurations
  const importFileBtn = document.getElementById("import-file-btn");
  const importFileInput = document.getElementById("import-file-input");

  if (importFileBtn && importFileInput) {
    importFileBtn.addEventListener("click", () => {
      importFileInput.click();
    });

    importFileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target.result;
          let parsedData = null;

          // Attempt to parse content as JSON first
          try {
            parsedData = JSON.parse(content);
          } catch (jsonErr) {
            // If JSON fails, it might be an exported JS file.
            // Isolate everything before the export definitions to avoid matching JS block brackets
            const parts = content.split("// Export data");
            const dataPart = parts[0];

            const startIdx = dataPart.indexOf("{");
            const endIdx = dataPart.lastIndexOf("}");
            if (startIdx !== -1 && endIdx !== -1) {
              const jsonSubstring = dataPart.substring(startIdx, endIdx + 1);
              parsedData = JSON.parse(jsonSubstring);
            } else {
              throw new Error("Could not find resume data object inside the selected file.");
            }
          }

          // Validate that the parsed object has standard keys like "personal"
          if (!parsedData || !parsedData.personal || !parsedData.personal.name) {
            throw new Error("Invalid file format. Make sure the file contains your personal resume details.");
          }

          // Save to localStorage
          localStorage.setItem("customResumeData", JSON.stringify(parsedData));
          
          // Show status and reload
          showStatus("Resume configuration imported successfully! Reloading fields...", "success");
          setTimeout(() => {
            window.location.reload();
          }, 1500);

        } catch (err) {
          showStatus("Import failed: " + err.message, "error");
        }
      };
      reader.readAsText(file);
      // Clear input so same file can be re-selected if needed
      importFileInput.value = "";
    });
  }

  // Reset to static code values
  const resetDataBtn = document.getElementById("reset-data-btn");
  if (resetDataBtn) {
    resetDataBtn.addEventListener("click", () => {
      if (confirm("This will erase all changes you made in the browser and load default records. Continue?")) {
        localStorage.removeItem("customResumeData");
        window.location.reload();
      }
    });
  }

  // UI helper for feedback notifications
  function showStatus(message, type) {
    const feedback = document.getElementById("admin-status-message");
    feedback.style.display = "block";
    feedback.className = `form-status ${type}`;
    feedback.innerHTML = type === "success" 
      ? `<i class="fa-solid fa-circle-check"></i> ${message}`
      : `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
    
    // Auto-scroll to status area
    feedback.scrollIntoView({ behavior: "smooth", block: "center" });
    
    // Auto fade after 5 seconds on success
    if (type === "success") {
      setTimeout(() => {
        feedback.style.display = "none";
      }, 5000);
    }
  }

  /* ==========================================================================
     ACCESS SECURITY CREDENTIALS UPDATE FORM
     ========================================================================== */
  const settingsForm = document.getElementById("settings-form");
  const settingsUser = document.getElementById("settings-username");
  const settingsPass = document.getElementById("settings-password");
  const settingsConfirm = document.getElementById("settings-confirm-password");

  if (settingsForm) {
    // Populate current username on loads
    settingsUser.value = localStorage.getItem("adminUsername") || "Mathesh99";

    settingsForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const userVal = settingsUser.value.trim();
      const passVal = settingsPass.value;
      const confirmVal = settingsConfirm.value;

      if (!userVal) {
        alert("Username cannot be blank!");
        return;
      }

      if (passVal !== confirmVal) {
        alert("New passwords do not match! Please check your entry.");
        return;
      }

      if (passVal.length < 4) {
        alert("Password must be at least 4 characters long!");
        return;
      }

      // Save credentials locally
      localStorage.setItem("adminUsername", userVal);
      localStorage.setItem("adminPassword", passVal);

      // Clear input fields
      settingsPass.value = "";
      settingsConfirm.value = "";

      showStatus("Admin access credentials updated successfully!", "success");
    });
  }

  /* ==========================================================================
     GITHUB AUTO-SYNC CMS INTEGRATION
     ========================================================================== */
  const githubSyncForm = document.getElementById("github-sync-form");
  const normalizeRepo = (input) => {
    return (input || "")
      .trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/^\/+|\/+$/g, "")
      .trim();
  };

  const normalizeToken = (input) => {
    return (input || "")
      .trim()
      .replace(/^Bearer\s+/i, "")
      .replace(/["']/g, "")
      .trim();
  };

  const githubRepoInput = document.getElementById("github-repo");
  const githubTokenInput = document.getElementById("github-token");
  const githubSyncBtn = document.getElementById("github-sync-btn");

  if (githubSyncForm) {
    // Populate stored GitHub configuration on load
    githubRepoInput.value = normalizeRepo(localStorage.getItem("githubRepo")) || "mathesh99/Resume";
    githubTokenInput.value = normalizeToken(localStorage.getItem("githubToken")) || "";

    // Save GitHub configuration listener
    githubSyncForm.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const repoVal = normalizeRepo(githubRepoInput.value);
      const tokenVal = normalizeToken(githubTokenInput.value);

      if (!repoVal || !tokenVal) {
        alert("Both Repository Path and Token are required! (Example: mathesh99/Resume)");
        return;
      }

      localStorage.setItem("githubRepo", repoVal);
      localStorage.setItem("githubToken", tokenVal);
      githubRepoInput.value = repoVal;

      showStatus("GitHub configurations saved successfully!", "success");
    });
  }

  if (githubSyncBtn) {
    githubSyncBtn.addEventListener("click", async () => {
      const rawRepo = localStorage.getItem("githubRepo") || "mathesh99/Resume";
      const rawToken = localStorage.getItem("githubToken");
      const repo = normalizeRepo(rawRepo);
      const token = normalizeToken(rawToken);

      if (!token) {
        // Switch tab to the GitHub settings view to help the user configure PAT credentials
        const tabBtn = document.querySelector('.admin-tab-btn[data-target="panel-github"]');
        if (tabBtn) {
          tabBtn.click();
        }
        alert("Please enter and save your GitHub Personal Access Token (PAT) first to enable auto-sync!");
        return;
      }

      // Display loading state
      githubSyncBtn.disabled = true;
      const originalHtml = githubSyncBtn.innerHTML;
      githubSyncBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Syncing...`;
      showStatus("1/3: Connecting to GitHub repository & verifying...", "info");

      try {
        // 1. Serialize active workspace data state
        const state = serializeResumeState();
        const fileContent = buildResumeDataFileContent(state);

        // Check file size against GitHub Contents API 1MB limit
        const utf8Bytes = new TextEncoder().encode(fileContent);
        if (utf8Bytes.byteLength > 1000000) {
          const sizeKb = (utf8Bytes.byteLength / 1024).toFixed(1);
          throw new Error(`Resume dataset is ${sizeKb} KB. GitHub Contents API only allows files under 1000 KB (1 MB). If you uploaded a large PDF or high-res photo, please compress it or use an external link.`);
        }

        const targetFilePath = "resume-data.js";
        const apiUrl = `https://api.github.com/repos/${repo}/contents/${targetFilePath}`;

        // 2. Fetch the target file's current SHA from GitHub API (timestamp query prevents 409 SHA conflicts)
        const getResponse = await fetch(`${apiUrl}?_=${Date.now()}`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Accept": "application/vnd.github.v3+json"
          }
        });

        let fileSha = "";
        if (getResponse.ok) {
          const fileData = await getResponse.json();
          fileSha = fileData.sha;
        } else if (getResponse.status === 401 || getResponse.status === 403) {
          const errData = await getResponse.json().catch(() => ({}));
          throw new Error(`GitHub Authentication failed (Status ${getResponse.status}): ${errData.message || "Invalid or expired token / insufficient permissions. Make sure token has 'repo' or 'Contents: Read and write' permissions."}`);
        } else if (getResponse.status === 404) {
          // File doesn't exist yet, which is fine
        } else {
          const errData = await getResponse.json().catch(() => ({}));
          throw new Error(errData.message || `Failed to fetch file metadata from GitHub (Status ${getResponse.status}).`);
        }

        // 3. Convert content text into UTF-8 base64 encoding
        showStatus("2/3: Encoding resume dataset...", "info");
        let binaryString = "";
        const len = utf8Bytes.byteLength;
        const chunkSize = 65536; // 64KB chunks
        for (let i = 0; i < len; i += chunkSize) {
          const chunk = utf8Bytes.subarray(i, i + chunkSize);
          binaryString += String.fromCharCode.apply(null, chunk);
        }
        const base64Content = btoa(binaryString);

        // 4. Send PUT request to update the file in the repository
        showStatus("3/3: Pushing commit to GitHub repository...", "info");
        const putResponse = await fetch(apiUrl, {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
            "Accept": "application/vnd.github.v3+json"
          },
          body: JSON.stringify({
            message: "Update resume data via Admin Dashboard Sync",
            content: base64Content,
            sha: fileSha || undefined
          })
        });

        if (!putResponse.ok) {
          const errData = await putResponse.json().catch(() => ({}));
          throw new Error(errData.message || `Failed to update file on GitHub (Status ${putResponse.status}).`);
        }

        // Keep local in-memory, browser storage, and local disk (when running server.js) in sync
        data = state;
        window.resumeData = state;
        localStorage.setItem("customResumeData", JSON.stringify(state));
        await trySaveToLocalServer(fileContent);

        showStatus("Successfully synchronized data back to GitHub! Pages deployment started. Live in 30-45 seconds.", "success");
        alert("Successfully synchronized! GitHub Pages will rebuild. The changes will be live globally in 30-45 seconds!");

      } catch (err) {
        console.error("GitHub Sync error:", err);
        let errorMsg = err.message || "Unknown error";
        if (errorMsg === "Failed to fetch") {
          if (!navigator.onLine) {
            errorMsg = "Your device appears offline. Please check your internet connection.";
          } else {
            errorMsg = "Network request failed to reach api.github.com.\n\nTroubleshooting Checklist:\n1. If you use Brave Browser, disable 'Brave Shields' for this page (it blocks GitHub API calls).\n2. If using uBlock Origin / Adblock, whitelist this page.\n3. Make sure your GitHub token has 'repo' scope (classic PAT) or 'Contents: Read and write' (Fine-grained PAT).\n4. Check if a VPN or proxy is blocking api.github.com.\n5. Confirm repository path is simply 'mathesh99/Resume' without http:// or spaces.";
          }
        }
        showStatus("GitHub Sync failed: " + errorMsg, "error");
        alert("Sync failed: " + errorMsg);
      } finally {
        githubSyncBtn.disabled = false;
        githubSyncBtn.innerHTML = originalHtml;
      }
    });
  }

  // Pull latest published configuration from GitHub repository
  const pullLatestFromGitHub = async () => {
    const rawRepo = localStorage.getItem("githubRepo") || "mathesh99/Resume";
    const rawToken = localStorage.getItem("githubToken");
    const repo = normalizeRepo(rawRepo);
    const token = normalizeToken(rawToken);

    showStatus("Fetching latest resume-data.js from GitHub...", "info");

    try {
      const headers = {
        "Accept": "application/vnd.github.v3+json"
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(`https://api.github.com/repos/${repo}/contents/resume-data.js?_=${Date.now()}`, {
        method: "GET",
        headers
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Failed to fetch from GitHub (Status ${res.status})`);
      }

      const fileData = await res.json();
      const binaryString = atob(fileData.content.replace(/\s/g, ""));
      const utf8Bytes = Uint8Array.from(binaryString, c => c.charCodeAt(0));
      const textContent = new TextDecoder().decode(utf8Bytes);

      const startIdx = textContent.indexOf("{");
      const endIdx = textContent.lastIndexOf("}");
      if (startIdx === -1 || endIdx === -1) {
        throw new Error("Could not find valid resumeData JSON in remote file.");
      }
      const parsed = JSON.parse(textContent.slice(startIdx, endIdx + 1));

      data = parsed;
      window.resumeData = parsed;
      localStorage.setItem("customResumeData", JSON.stringify(parsed));
      await trySaveToLocalServer(buildResumeDataFileContent(parsed));
      loadDatabase();

      showStatus("Successfully loaded latest changes from GitHub!", "success");
      alert("Successfully loaded the latest data from GitHub! All forms updated.");
    } catch (err) {
      showStatus("Failed to pull from GitHub: " + err.message, "error");
      alert("Could not pull from GitHub: " + err.message);
    }
  };

  const githubPullBtn = document.getElementById("github-pull-btn");
  if (githubPullBtn) {
    githubPullBtn.addEventListener("click", pullLatestFromGitHub);
  }
});
