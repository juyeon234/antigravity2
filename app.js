// State Management
let allBooks = [];
let selectedBook = null;
let currentRating = 5;
let apiReady = true; // LocalStorage 버전에선 API가 항상 준비되어 있습니다.

// DOM Elements
const sections = {
    dashboard: document.getElementById('dashboard'),
    'book-list': document.getElementById('book-list'),
    'book-form': document.getElementById('book-form')
};

const navItems = document.querySelectorAll('.menu-item');
const sectionTitle = document.getElementById('section-title');
const sectionSubtitle = document.getElementById('section-subtitle');

/* LocalStorage 기반 API 구현체 (GitHub Pages 정적 호스팅용) */
const localStorageApi = {
    get_books: () => {
        try {
            const data = localStorage.getItem('booklog_data');
            const books = data ? JSON.parse(data) : [];
            // 최신 등록이 앞으로 오도록 역순 정렬
            const sortedBooks = [...books].reverse();
            return Promise.resolve({ success: true, data: sortedBooks });
        } catch (e) {
            return Promise.resolve({ success: false, error: e.toString() });
        }
    },
    
    add_book: (bookData) => {
        try {
            const data = localStorage.getItem('booklog_data');
            const books = data ? JSON.parse(data) : [];
            
            const newBook = {
                id: generateUUID(),
                title: bookData.title.trim(),
                author: bookData.author.trim(),
                publisher: (bookData.publisher || '').trim(),
                start_date: bookData.start_date || '',
                end_date: bookData.end_date || '',
                review: bookData.review || '',
                rating: parseInt(bookData.rating || 5),
                created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };
            
            books.push(newBook);
            localStorage.setItem('booklog_data', JSON.stringify(books));
            return Promise.resolve({ success: true, data: newBook });
        } catch (e) {
            return Promise.resolve({ success: false, error: e.toString() });
        }
    },
    
    update_book: (bookId, bookData) => {
        try {
            const data = localStorage.getItem('booklog_data');
            let books = data ? JSON.parse(data) : [];
            const index = books.findIndex(b => b.id === bookId);
            
            if (index === -1) {
                return Promise.resolve({ success: false, error: '해당 도서를 찾을 수 없습니다.' });
            }
            
            books[index] = {
                ...books[index],
                title: bookData.title.trim(),
                author: bookData.author.trim(),
                publisher: (bookData.publisher || '').trim(),
                start_date: bookData.start_date || '',
                end_date: bookData.end_date || '',
                review: bookData.review || '',
                rating: parseInt(bookData.rating || 5)
            };
            
            localStorage.setItem('booklog_data', JSON.stringify(books));
            return Promise.resolve({ success: true });
        } catch (e) {
            return Promise.resolve({ success: false, error: e.toString() });
        }
    },
    
    delete_book: (bookId) => {
        try {
            const data = localStorage.getItem('booklog_data');
            let books = data ? JSON.parse(data) : [];
            const initialLength = books.length;
            books = books.filter(b => b.id !== bookId);
            
            if (books.length === initialLength) {
                return Promise.resolve({ success: false, error: '해당 도서를 찾을 수 없습니다.' });
            }
            
            localStorage.setItem('booklog_data', JSON.stringify(books));
            return Promise.resolve({ success: true });
        } catch (e) {
            return Promise.resolve({ success: false, error: e.toString() });
        }
    },
    
    get_stats: () => {
        try {
            const data = localStorage.getItem('booklog_data');
            const books = data ? JSON.parse(data) : [];
            
            let totalBooks = books.length;
            let totalRating = 0;
            let monthlyCounts = {};
            
            books.forEach(book => {
                totalRating += parseInt(book.rating || 0);
                
                // 완독일 기준 월별 카운트 (YYYY-MM-DD -> YYYY-MM)
                const endDate = book.end_date || '';
                if (endDate.length >= 7) {
                    const monthKey = endDate.substring(0, 7);
                    monthlyCounts[monthKey] = (monthlyCounts[monthKey] || 0) + 1;
                }
            });
            
            const avgRating = totalBooks > 0 ? parseFloat((totalRating / totalBooks).toFixed(2)) : 0.0;
            
            // 월별 통계 오름차순 정렬
            const sortedMonths = Object.keys(monthlyCounts).sort();
            const monthlyData = sortedMonths.map(m => ({
                month: m,
                count: monthlyCounts[m]
            }));
            
            return Promise.resolve({
                success: true,
                data: {
                    total_books: totalBooks,
                    avg_rating: avgRating,
                    monthly_data: monthlyData
                }
            });
        } catch (e) {
            return Promise.resolve({ success: false, error: e.toString() });
        }
    }
};

// API Bridge Resolver (로컬스토리지를 항상 사용하도록 지정)
function getApi() {
    return localStorageApi;
}

// UUID 생성 도우미 (클라이언트 사이드 전용)
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupRatingSelector();
    setupFormEvent();
    setupModalEvents();
    setupFilterEvents();
    setupBackupEvents(); // 백업 및 복원 이벤트 추가

    // quick-add button helper
    document.getElementById('quick-add-btn').addEventListener('click', () => {
        switchSection('book-form');
    });

    // 앱 데이터 즉시 로드
    loadAllData();
});

// Global data reload
function loadAllData() {
    loadDashboard();
    loadBooks();
}

/* 1. Navigation & Screen Switching (SPA) */
function setupNavigation() {
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('data-target');
            switchSection(target);
        });
    });
}

function switchSection(targetSectionId) {
    if (targetSectionId === 'book-form' && !selectedBook) {
        resetForm();
    }

    // Toggle Section visibility
    Object.keys(sections).forEach(key => {
        if (key === targetSectionId) {
            sections[key].classList.add('active');
        } else {
            sections[key].classList.remove('active');
        }
    });

    // Update Navigation Active state
    navItems.forEach(item => {
        if (item.getAttribute('data-target') === targetSectionId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Header Text updates
    if (targetSectionId === 'dashboard') {
        sectionTitle.textContent = '대시보드';
        sectionSubtitle.textContent = '나의 독서 습관과 요약 통계를 확인해보세요.';
    } else if (targetSectionId === 'book-list') {
        sectionTitle.textContent = '독서 기록 조회';
        sectionSubtitle.textContent = '지금까지 읽은 모든 책의 감상문을 모아보세요.';
        loadBooks();
    } else if (targetSectionId === 'book-form') {
        if (selectedBook) {
            sectionTitle.textContent = '독서 기록 수정';
            sectionSubtitle.textContent = '작성했던 독서 정보를 변경하고 저장할 수 있습니다.';
            document.getElementById('form-heading-title').textContent = '독서 기록 수정';
        } else {
            sectionTitle.textContent = '독서 기록 작성';
            sectionSubtitle.textContent = '새로운 책을 읽고 느낀 점을 자유롭게 기록하세요.';
            document.getElementById('form-heading-title').textContent = '새 독서 기록 작성';
        }
    }
}

/* 2. Dashboard Loader & Chart Builder */
function loadDashboard() {
    getApi().get_stats().then(response => {
        if (response.success) {
            const stats = response.data;
            document.getElementById('stat-total-books').innerHTML = `${stats.total_books} <span class="unit">권</span>`;
            document.getElementById('stat-avg-rating').innerHTML = `${stats.avg_rating.toFixed(1)} <span class="unit">/ 5.0</span>`;

            renderChart(stats.monthly_data);
        } else {
            console.error("통계 로딩 실패:", response.error);
        }
    }).catch(err => {
        console.error("통계 API 통신 오류:", err);
    });
}

function renderChart(monthlyData) {
    const chartContainer = document.getElementById('monthly-bar-chart');
    chartContainer.innerHTML = '';

    if (!monthlyData || monthlyData.length === 0) {
        chartContainer.innerHTML = '<div class="chart-empty-message">데이터가 존재하지 않습니다. 책을 등록하고 완독 날짜를 기록해 보세요!</div>';
        return;
    }

    const maxCount = Math.max(...monthlyData.map(d => d.count), 1);
    const chartData = monthlyData.slice(-12);

    chartData.forEach(item => {
        const barGroup = document.createElement('div');
        barGroup.className = 'chart-bar-group';

        const heightPercent = (item.count / maxCount) * 100;
        const monthParts = item.month.split('-');
        const monthLabel = monthParts.length > 1 ? `${monthParts[1]}월` : item.month;

        barGroup.innerHTML = `
            <span class="chart-bar-value">${item.count}권</span>
            <div class="chart-bar" style="height: 0%"></div>
            <span class="chart-bar-label">${monthLabel}</span>
        `;

        chartContainer.appendChild(barGroup);

        setTimeout(() => {
            const bar = barGroup.querySelector('.chart-bar');
            if (bar) {
                bar.style.height = `${Math.max(heightPercent, 5)}%`;
            }
        }, 50);
    });
}

/* 3. Book List Loader & Filter/Search */
function loadBooks() {
    getApi().get_books().then(response => {
        if (response.success) {
            allBooks = response.data;
            applyFiltersAndRender();
        } else {
            console.error("도서 목록 로딩 실패:", response.error);
        }
    }).catch(err => {
        console.error("도서 목록 API 통신 오류:", err);
    });
}

function setupFilterEvents() {
    document.getElementById('search-input').addEventListener('input', applyFiltersAndRender);
    document.getElementById('sort-select').addEventListener('change', applyFiltersAndRender);
}

function applyFiltersAndRender() {
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    const sortValue = document.getElementById('sort-select').value;

    let filteredBooks = allBooks.filter(book => {
        const titleMatch = book.title && book.title.toLowerCase().includes(searchQuery);
        const authorMatch = book.author && book.author.toLowerCase().includes(searchQuery);
        return titleMatch || authorMatch;
    });

    if (sortValue === 'latest') {
        filteredBooks.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (sortValue === 'rating-desc') {
        filteredBooks.sort((a, b) => b.rating - a.rating);
    } else if (sortValue === 'rating-asc') {
        filteredBooks.sort((a, b) => a.rating - b.rating);
    } else if (sortValue === 'title-asc') {
        filteredBooks.sort((a, b) => a.title.localeCompare(b.title, 'ko'));
    }

    renderBooks(filteredBooks);
}

function renderBooks(books) {
    const gridContainer = document.getElementById('books-grid-container');
    gridContainer.innerHTML = '';

    if (books.length === 0) {
        gridContainer.innerHTML = `
            <div class="grid-empty-state">
                <ion-icon name="search-outline"></ion-icon>
                <p>조건에 부합하는 도서 기록이 없습니다.</p>
            </div>
        `;
        return;
    }

    books.forEach(book => {
        const card = document.createElement('div');
        card.className = 'book-card';
        card.addEventListener('click', () => openDetailModal(book));

        let starsHtml = '';
        for (let i = 1; i <= 5; i++) {
            if (i <= book.rating) {
                starsHtml += '<ion-icon name="star"></ion-icon>';
            } else {
                starsHtml += '<ion-icon name="star" class="star-empty"></ion-icon>';
            }
        }

        const dateRange = book.start_date && book.end_date 
            ? `${book.start_date} ~ ${book.end_date}` 
            : '기간 기록 없음';

        card.innerHTML = `
            <div class="book-card-header">
                <h4 class="book-card-title">${escapeHtml(book.title)}</h4>
                <span class="book-card-author">
                    <ion-icon name="person-outline"></ion-icon>
                    <span>${escapeHtml(book.author)}</span>
                </span>
            </div>
            <div class="book-card-middle">
                <div class="book-card-rating">
                    ${starsHtml}
                </div>
            </div>
            <div class="book-card-footer">
                <span class="book-card-publisher">${escapeHtml(book.publisher || '-')}</span>
                <span class="book-card-dates">
                    <ion-icon name="calendar-outline"></ion-icon>
                    <span>${dateRange}</span>
                </span>
            </div>
        `;

        gridContainer.appendChild(card);
    });
}

/* 4. Book Form Component (Create/Update) */
function setupRatingSelector() {
    const starContainer = document.getElementById('star-rating-selector');
    const stars = starContainer.querySelectorAll('.star-icon');
    const ratingInput = document.getElementById('form-rating');
    const ratingText = document.getElementById('rating-text');

    const ratingDescriptions = {
        1: '1점 (아주 아쉬움)',
        2: '2점 (조금 아쉬움)',
        3: '3점 (보통)',
        4: '4점 (추천함)',
        5: '5점 (아주 좋음)'
    };

    stars.forEach(star => {
        star.addEventListener('click', () => {
            const val = parseInt(star.getAttribute('data-value'));
            currentRating = val;
            ratingInput.value = val;
            ratingText.textContent = ratingDescriptions[val];
            
            stars.forEach(s => {
                const sVal = parseInt(s.getAttribute('data-value'));
                if (sVal <= val) {
                    s.classList.add('active');
                } else {
                    s.classList.remove('active');
                }
            });
        });

        star.addEventListener('mouseenter', () => {
            const val = parseInt(star.getAttribute('data-value'));
            stars.forEach(s => {
                const sVal = parseInt(s.getAttribute('data-value'));
                if (sVal <= val) {
                    s.classList.add('hover');
                } else {
                    s.classList.remove('hover');
                }
            });
        });

        star.addEventListener('mouseleave', () => {
            stars.forEach(s => s.classList.remove('hover'));
        });
    });
}

function setupFormEvent() {
    const form = document.getElementById('record-form');
    const cancelBtn = document.getElementById('form-cancel-btn');

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const bookId = document.getElementById('form-book-id').value;
        const title = document.getElementById('form-title').value.trim();
        const author = document.getElementById('form-author').value.trim();
        const publisher = document.getElementById('form-publisher').value.trim();
        const startDate = document.getElementById('form-start-date').value;
        const endDate = document.getElementById('form-end-date').value;
        const review = document.getElementById('form-review').value;
        const rating = parseInt(document.getElementById('form-rating').value);

        if (startDate && endDate && startDate > endDate) {
            alert('독서 시작 날짜가 종료 날짜보다 늦을 수 없습니다.');
            return;
        }

        const bookData = {
            title,
            author,
            publisher,
            start_date: startDate,
            end_date: endDate,
            review,
            rating
        };

        if (bookId) {
            getApi().update_book(bookId, bookData).then(response => {
                if (response.success) {
                    showToast('성공적으로 수정되었습니다.');
                    selectedBook = null;
                    resetForm();
                    loadAllData();
                    switchSection('book-list');
                } else {
                    alert('도서 수정 오류: ' + response.error);
                }
            }).catch(err => alert("수정 API 통신 오류: " + err));
        } else {
            getApi().add_book(bookData).then(response => {
                if (response.success) {
                    showToast('도서가 기록되었습니다.');
                    resetForm();
                    loadAllData();
                    switchSection('book-list');
                } else {
                    alert('도서 등록 오류: ' + response.error);
                }
            }).catch(err => alert("등록 API 통신 오류: " + err));
        }
    });

    cancelBtn.addEventListener('click', () => {
        resetForm();
        if (selectedBook) {
            openDetailModal(selectedBook);
            selectedBook = null;
        } else {
            switchSection('book-list');
        }
    });
}

function resetForm() {
    document.getElementById('form-book-id').value = '';
    document.getElementById('form-title').value = '';
    document.getElementById('form-author').value = '';
    document.getElementById('form-publisher').value = '';
    document.getElementById('form-start-date').value = '';
    document.getElementById('form-end-date').value = '';
    document.getElementById('form-review').value = '';
    
    currentRating = 5;
    document.getElementById('form-rating').value = 5;
    document.getElementById('rating-text').textContent = '5점 (아주 좋음)';
    const stars = document.querySelectorAll('#star-rating-selector .star-icon');
    stars.forEach(s => s.classList.add('active'));
    
    document.getElementById('form-submit-btn').querySelector('span').textContent = '저장하기';
}

function fillFormForEdit(book) {
    document.getElementById('form-book-id').value = book.id;
    document.getElementById('form-title').value = book.title;
    document.getElementById('form-author').value = book.author;
    document.getElementById('form-publisher').value = book.publisher || '';
    document.getElementById('form-start-date').value = book.start_date || '';
    document.getElementById('form-end-date').value = book.end_date || '';
    document.getElementById('form-review').value = book.review || '';
    
    const val = book.rating;
    currentRating = val;
    document.getElementById('form-rating').value = val;
    
    const ratingDescriptions = {
        1: '1점 (아주 아쉬움)',
        2: '2점 (조금 아쉬움)',
        3: '3점 (보통)',
        4: '4점 (추천함)',
        5: '5점 (아주 좋음)'
    };
    document.getElementById('rating-text').textContent = ratingDescriptions[val] || '';

    const stars = document.querySelectorAll('#star-rating-selector .star-icon');
    stars.forEach(s => {
        const sVal = parseInt(s.getAttribute('data-value'));
        if (sVal <= val) {
            s.classList.add('active');
        } else {
            s.classList.remove('active');
        }
    });

    document.getElementById('form-submit-btn').querySelector('span').textContent = '수정 완료';
}

/* 5. Detail Modal Component & Confirmation Dialog */
const detailModal = document.getElementById('detail-modal');
const confirmDialog = document.getElementById('confirm-dialog');
let activeBookIdForDelete = null;

function setupModalEvents() {
    const closeBtn = document.getElementById('modal-close-btn');
    const closeBtnBottom = document.getElementById('modal-close-btn-bottom');
    const editBtn = document.getElementById('modal-edit-btn');
    const deleteBtn = document.getElementById('modal-delete-btn');

    closeBtn.addEventListener('click', closeDetailModal);
    closeBtnBottom.addEventListener('click', closeDetailModal);
    detailModal.addEventListener('click', (e) => {
        if (e.target === detailModal) closeDetailModal();
    });

    editBtn.addEventListener('click', () => {
        if (selectedBook) {
            fillFormForEdit(selectedBook);
            closeDetailModal();
            switchSection('book-form');
        }
    });

    deleteBtn.addEventListener('click', () => {
        if (selectedBook) {
            activeBookIdForDelete = selectedBook.id;
            openConfirmDialog();
        }
    });

    document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirmDialog);
    document.getElementById('confirm-ok-btn').addEventListener('click', () => {
        if (activeBookIdForDelete) {
            getApi().delete_book(activeBookIdForDelete).then(response => {
                if (response.success) {
                    closeConfirmDialog();
                    closeDetailModal();
                    showToast('성공적으로 삭제되었습니다.');
                    selectedBook = null;
                    loadAllData();
                    switchSection('book-list');
                } else {
                    alert('도서 삭제 오류: ' + response.error);
                }
            }).catch(err => alert("삭제 API 통신 오류: " + err));
        }
    });
}

function openDetailModal(book) {
    selectedBook = book;

    document.getElementById('modal-title').textContent = book.title;
    document.getElementById('modal-author').textContent = book.author;
    document.getElementById('modal-publisher').textContent = book.publisher || '출판사 없음';
    document.getElementById('modal-rating-value').textContent = book.rating;
    
    const dateRange = book.start_date && book.end_date 
        ? `${book.start_date} ~ ${book.end_date}` 
        : '기간 기록 없음';
    document.getElementById('modal-dates-value').textContent = dateRange;

    const reviewContent = book.review && book.review.trim() !== ''
        ? escapeHtml(book.review)
        : '<span class="text-muted">작성된 감상문이 없습니다. 감상을 적어 기록을 채워보세요!</span>';
    document.getElementById('modal-review').innerHTML = reviewContent;

    detailModal.classList.add('active');
}

function closeDetailModal() {
    detailModal.classList.remove('active');
}

function openConfirmDialog() {
    confirmDialog.classList.add('active');
}

function closeConfirmDialog() {
    confirmDialog.classList.remove('active');
    activeBookIdForDelete = null;
}

/* 6. Data Backup & Import System */
function setupBackupEvents() {
    const exportBtn = document.getElementById('btn-export');
    const importBtn = document.getElementById('btn-import');
    const fileInput = document.getElementById('import-file-input');

    // JSON 내보내기 (백업)
    exportBtn.addEventListener('click', () => {
        const data = localStorage.getItem('booklog_data');
        const books = data ? JSON.parse(data) : [];

        if (books.length === 0) {
            alert('백업할 독서 기록이 없습니다.');
            return;
        }

        const jsonString = JSON.stringify(books, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const filename = `booklog_backup_${dateStr}.json`;

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('성공적으로 백업 파일이 다운로드되었습니다.');
    });

    // JSON 가져오기 트리거
    importBtn.addEventListener('click', () => {
        fileInput.click();
    });

    // 파일 로드 및 유효성 검증 후 덮어쓰기
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedData = JSON.parse(event.target.result);
                
                // 데이터 유효성 검사
                if (!Array.isArray(importedData)) {
                    throw new Error('데이터 형식이 올바르지 않습니다. (배열 형태 필요)');
                }

                // 각 아이템 필수 요소 검증
                importedData.forEach((item, idx) => {
                    if (!item.title || !item.author || !item.id) {
                        throw new Error(`데이터 유효성 검증 실패 (인덱스: ${idx} - 제목, 저자, ID 필드는 필수입니다.)`);
                    }
                });

                if (confirm(`불러온 백업 파일에서 ${importedData.length}개의 기록을 가져옵니다. 기존 데이터는 덮어쓰기 됩니다. 진행하시겠습니까?`)) {
                    localStorage.setItem('booklog_data', JSON.stringify(importedData));
                    showToast('성공적으로 데이터를 복원했습니다.');
                    loadAllData();
                    switchSection('dashboard');
                }
            } catch (err) {
                alert('복원 실패: ' + err.message);
            }
            // 인풋 리셋
            fileInput.value = '';
        };
        reader.readAsText(file);
    });
}

/* 7. Utility Functions */
function showToast(message) {
    const toast = document.getElementById('toast-notification');
    const toastMsg = document.getElementById('toast-message');
    
    toastMsg.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2800);
}

function escapeHtml(string) {
    if (!string) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return string.replace(/[&<>"']/g, function(m) { return map[m]; });
}
