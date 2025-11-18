document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const templateToggle = document.getElementById('template-toggle');
    const templateUpload = document.getElementById('template-upload');
    const guestPhotoUpload = document.getElementById('guest-photo');
    const templateStatus = templateUpload.nextElementSibling.nextElementSibling;
    const guestPhotoStatus = guestPhotoUpload.nextElementSibling.nextElementSibling;
    const generateBtn = document.getElementById('generate-btn');
    const clearBtn = document.getElementById('clear-btn');
    const downloadBtn = document.getElementById('download-btn');
    const widthInput = document.getElementById('image-width');
    const heightInput = document.getElementById('image-height');
    const xInput = document.getElementById('x-position');
    const yInput = document.getElementById('y-position');
    const uploadProgress = document.getElementById('upload-progress');
    const previewPlaceholder = document.getElementById('preview-placeholder');
    const canvasContainer = document.getElementById('canvas-container');
    const previewCanvas = document.getElementById('preview-canvas');
    const loadingOverlay = document.getElementById('loading-overlay');
    const generatedImageInfo = document.getElementById('generated-image-info');
    const infoTemplate = document.getElementById('info-template');
    const infoPhoto = document.getElementById('info-photo');
    const infoDimensions = document.getElementById('info-dimensions');
    const infoPosition = document.getElementById('info-position');
    
    // --- State Variables ---
    let templateFile = null;
    let guestPhotoFile = null;
    let finalCanvasImageURL = null;

    // Set initial button states
    generateBtn.disabled = true;
    downloadBtn.disabled = true;
    clearBtn.disabled = true;

    // --- Utility Functions ---

    /**
     * Shows a floating notification on the screen.
     * @param {string} message The message to display.
     * @param {('success'|'warning'|'error'|'info')} type The type of notification.
     */
    function showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas ${getIcon(type)}"></i>
            <span>${message}</span>
        `;
        document.body.appendChild(notification);

        // Auto-hide the notification after 4 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            // Remove after transition
            setTimeout(() => notification.remove(), 300); 
        }, 4000);

        function getIcon(t) {
            switch (t) {
                case 'success': return 'fa-check-circle';
                case 'warning': return 'fa-exclamation-triangle';
                case 'error': return 'fa-times-circle';
                case 'info': return 'fa-info-circle';
                default: return 'fa-info-circle';
            }
        }
    }

    /**
     * Updates the status text and checks if generation should be enabled.
     */
    function updateFileStatusAndCheck() {
        // Update template status
        if (templateFile) {
            templateStatus.innerHTML = `<i class="fas fa-check-circle" style="color: var(--success);"></i> Template file: ${templateFile.name}`;
        } else {
            templateStatus.innerHTML = `<i class="far fa-file"></i> No file selected`;
        }

        // Update guest photo status
        if (guestPhotoFile) {
            guestPhotoStatus.innerHTML = `<i class="fas fa-check-circle" style="color: var(--success);"></i> Photo selected: ${guestPhotoFile.name}`;
        } else {
            guestPhotoStatus.innerHTML = `<i class="far fa-image"></i> No photo selected (JPG/PNG)`;
        }

        // Enable/Disable Generate button
        if (templateFile && guestPhotoFile) {
            generateBtn.disabled = false;
            generateBtn.innerHTML = '<i class="fas fa-magic"></i> Generate Caricature';
        } else {
            generateBtn.disabled = true;
            generateBtn.innerHTML = '<i class="fas fa-magic"></i> Upload required files to generate';
        }
        
        // Enable/Disable Clear button
        clearBtn.disabled = !(templateFile || guestPhotoFile || finalCanvasImageURL);
    }

    // --- Event Listeners for File Inputs ---

    templateUpload.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file && file.type === 'image/png') {
            templateFile = file;
            updateFileStatusAndCheck();
            showNotification(`Template file '${file.name}' loaded.`, 'success');
        } else {
            templateFile = null;
            templateUpload.value = ''; // Clear input
            updateFileStatusAndCheck();
            if (file) {
                 showNotification('Template must be a PNG file.', 'error');
            }
        }
    });

    guestPhotoUpload.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file && (file.type === 'image/jpeg' || file.type === 'image/png')) {
            guestPhotoFile = file;
            updateFileStatusAndCheck();
            showNotification(`Guest photo '${file.name}' loaded.`, 'success');
        } else {
            guestPhotoFile = null;
            guestPhotoUpload.value = ''; // Clear input
            updateFileStatusAndCheck();
             if (file) {
                showNotification('Guest photo must be a JPG or PNG file.', 'error');
            }
        }
    });

    // --- Logic for Generation and Preview ---

    /**
     * Resets the canvas, placeholder, and all related state.
     */
    function resetPreviewState() {
        previewPlaceholder.style.display = 'block';
        canvasContainer.style.display = 'none';
        loadingOverlay.style.display = 'none';
        generatedImageInfo.style.display = 'none';
        downloadBtn.disabled = true;
        finalCanvasImageURL = null;
        uploadProgress.style.width = '0%';
        
        const ctx = previewCanvas.getContext('2d');
        ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    }
    
    /**
     * Clears all uploads and resets the interface.
     */
    clearBtn.addEventListener('click', () => {
        templateFile = null;
        guestPhotoFile = null;
        templateUpload.value = '';
        guestPhotoUpload.value = '';
        
        resetPreviewState();
        updateFileStatusAndCheck();
        showNotification('Caricature files and preview cleared.', 'info');
    });

    /**
     * Main function to perform the image manipulation and draw to canvas.
     */
    async function generateCaricature() {
        resetPreviewState();
        loadingOverlay.style.display = 'flex';
        previewPlaceholder.style.display = 'none';
        canvasContainer.style.display = 'block';
        
        generateBtn.disabled = true;
        clearBtn.disabled = true;
        
        try {
            // 1. Get user dimensions
            const targetWidth = parseInt(widthInput.value);
            const targetHeight = parseInt(heightInput.value);
            const targetX = parseInt(xInput.value);
            const targetY = parseInt(yInput.value);
            const useTemplate = templateToggle.checked;
            
            if (isNaN(targetWidth) || isNaN(targetHeight) || isNaN(targetX) || isNaN(targetY) || targetWidth <= 0 || targetHeight <= 0) {
                 throw new Error("Invalid dimension or position values.");
            }
            
            // 2. Load images
            const templateImage = new Image();
            const guestPhoto = new Image();
            
            // Helper function to load an image
            const loadImage = (file, imageElement) => new Promise((resolve, reject) => {
                imageElement.onload = () => resolve(imageElement);
                imageElement.onerror = () => reject(new Error(`Failed to load image: ${file.name}`));
                imageElement.src = URL.createObjectURL(file);
            });
            
            // Simulate upload/processing delay and progress (since we're not using a real server API)
            uploadProgress.style.width = '25%';
            await new Promise(r => setTimeout(r, 300));

            const [loadedTemplate, loadedGuest] = await Promise.all([
                loadImage(templateFile, templateImage),
                loadImage(guestPhotoFile, guestPhoto)
            ]);
            
            uploadProgress.style.width = '50%';
            await new Promise(r => setTimeout(r, 300));

            // 3. Setup Canvas (Use the full size of the template image for the final output)
            // Assuming the template defines the final output size
            const finalWidth = loadedTemplate.naturalWidth;
            const finalHeight = loadedTemplate.naturalHeight;

            previewCanvas.width = finalWidth;
            previewCanvas.height = finalHeight;
            const ctx = previewCanvas.getContext('2d');
            
            // Adjust canvas container max-width for better display of large templates
            canvasContainer.style.maxWidth = `${finalWidth > 700 ? 700 : finalWidth}px`; 
            
            // 4. Calculate guest photo scaling
            // Determine scale to fit guest photo into the target area (maintaining aspect ratio)
            const photoRatio = loadedGuest.naturalWidth / loadedGuest.naturalHeight;
            let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
            
            // Fit into target area
            if (targetWidth / targetHeight > photoRatio) {
                // Photo is 'taller' than the target area. Fit by height.
                drawHeight = targetHeight;
                drawWidth = targetHeight * photoRatio;
                offsetX = (targetWidth - drawWidth) / 2; // Center horizontally
            } else {
                // Photo is 'wider' than the target area. Fit by width.
                drawWidth = targetWidth;
                drawHeight = targetWidth / photoRatio;
                offsetY = (targetHeight - drawHeight) / 2; // Center vertically
            }
            
            // 5. Draw Sequence
            
            // A. Fill the entire canvas with white (FIX applied here)
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, finalWidth, finalHeight);
            
            // B. Draw the guest photo (Background layer)
            // Target coordinates and dimensions: targetX, targetY, targetWidth, targetHeight
            ctx.drawImage(
                loadedGuest, 
                0, 0, loadedGuest.naturalWidth, loadedGuest.naturalHeight, // Source full image
                targetX + offsetX, targetY + offsetY, drawWidth, drawHeight // Destination area
            );
            
            uploadProgress.style.width = '75%';
            await new Promise(r => setTimeout(r, 300));
            
            // C. Draw the template (Overlay/Frame layer)
            if (useTemplate) {
                 ctx.drawImage(loadedTemplate, 0, 0); // Template drawn over everything
            } else {
                 showNotification('Template overlay is disabled. Only guest photo is visible.', 'warning');
            }
            
            uploadProgress.style.width = '100%';
            await new Promise(r => setTimeout(r, 300));
            
            // 6. Finalize
            finalCanvasImageURL = previewCanvas.toDataURL('image/png');
            loadingOverlay.style.display = 'none';
            downloadBtn.disabled = false;
            
            // Update info box
            infoTemplate.textContent = loadedTemplate.name;
            infoPhoto.textContent = loadedGuest.name;
            infoDimensions.textContent = `${finalWidth}px (W) x ${finalHeight}px (H)`;
            infoPosition.textContent = `Target: ${targetWidth}x${targetHeight} at (${targetX}, ${targetY})`;
            generatedImageInfo.style.display = 'block';
            
            showNotification('Caricature generated successfully!', 'success');

        } catch (error) {
            console.error("Generation error:", error);
            resetPreviewState();
            showNotification(error.message || 'An unknown error occurred during generation.', 'error');
        } finally {
            generateBtn.disabled = false;
            clearBtn.disabled = false;
            generateBtn.innerHTML = '<i class="fas fa-magic"></i> Generate Caricature';
        }
    }
    
    generateBtn.addEventListener('click', generateCaricature);
    
    // --- Download Functionality ---
    downloadBtn.addEventListener('click', () => {
        if (finalCanvasImageURL) {
            const link = document.createElement('a');
            link.download = `caricature-${Date.now()}.png`;
            link.href = finalCanvasImageURL;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showNotification('Download started!', 'info');
        } else {
            showNotification('No generated image to download.', 'warning');
        }
    });
    
    // --- Initial Setup and Input Validation ---
    
    // Initial check for buttons
    updateFileStatusAndCheck();
    resetPreviewState();
    
    // Ensure number inputs only allow valid positive values and update UI on change
    const dimensionInputs = [widthInput, heightInput, xInput, yInput];
    dimensionInputs.forEach(input => {
        // Enforce min="0" or min="1" as set in HTML
        input.addEventListener('input', (e) => {
            let val = parseInt(e.target.value);
            const min = parseInt(e.target.getAttribute('min') || 0);
            
            if (isNaN(val) || val < min) {
                // Prevent showing invalid numbers, though the HTML already restricts them
                // This is a common client-side safeguard
                if (val < min) {
                    e.target.value = min;
                }
            }
            // Re-enable generate button if inputs change (to encourage re-generation)
            if (templateFile && guestPhotoFile) {
                generateBtn.innerHTML = '<i class="fas fa-magic"></i> Re-generate with new settings';
                generateBtn.disabled = false;
            }
        });
    });

    // Toggle text update
    const toggleText = templateToggle.nextElementSibling.nextElementSibling;
    templateToggle.addEventListener('change', () => {
        toggleText.textContent = templateToggle.checked ? 'Enabled' : 'Disabled';
        showNotification(`Template overlay is now ${templateToggle.checked ? 'Enabled' : 'Disabled'}.`, 'info');
    });

});