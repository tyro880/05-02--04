<template>
  <div class="container">
    <div class="header">
      <h1>🏠 租房管理系统</h1>
      <p>轻松管理你的看房记录，找到心仪的家</p>
    </div>

    <div class="filter-section">
      <div class="filter-row">
        <div class="filter-group">
          <label>预算上限（元/月）</label>
          <input
            type="number"
            v-model.number="filters.max_rent"
            placeholder="不限"
            min="0"
            @input="applyFilters"
          />
        </div>
        <div class="filter-group">
          <label>面积下限（㎡）</label>
          <input
            type="number"
            v-model.number="filters.min_area"
            placeholder="不限"
            min="0"
            step="0.1"
            @input="applyFilters"
          />
        </div>
        <div class="filter-group">
          <label>通勤上限（分钟）</label>
          <input
            type="number"
            v-model.number="filters.max_commute"
            placeholder="不限"
            min="0"
            @input="applyFilters"
          />
        </div>
        <div class="filter-group">
          <label>朝向偏好</label>
          <select v-model="filters.orientation" @change="applyFilters">
            <option value="">不限</option>
            <option value="朝南">朝南</option>
            <option value="朝北">朝北</option>
            <option value="朝东">朝东</option>
            <option value="朝西">朝西</option>
            <option value="南北通透">南北通透</option>
            <option value="东南">东南</option>
            <option value="西南">西南</option>
          </select>
        </div>
        <div class="filter-group">
          <label>排序方式</label>
          <select v-model="sortBy" @change="applyFilters">
            <option value="value_index">性价比</option>
            <option value="composite_score">综合得分</option>
            <option value="rent_price">租金</option>
            <option value="area">面积</option>
          </select>
        </div>
        <div class="filter-group">
          <label>排序顺序</label>
          <select v-model="sortOrder" @change="applyFilters">
            <option value="desc">降序</option>
            <option value="asc">升序</option>
          </select>
        </div>
        <button class="btn-reset" @click="resetFilters">
          🔄 重置
        </button>
      </div>
    </div>

    <div class="action-bar">
      <div class="stats">
        共 <strong>{{ rentals.length }}</strong> 个房源
        <span v-if="filters.max_rent || filters.min_area || filters.max_commute || filters.orientation" class="filter-active">
          （已筛选）
        </span>
      </div>
      <button class="btn-add" @click="showModal = true">
        ➕ 新增房源
      </button>
    </div>

    <div v-if="loading" class="loading">
      加载中...
    </div>

    <div v-else-if="rentals.length === 0" class="empty-state">
      <h2>暂无房源数据</h2>
      <p>点击上方"新增房源"按钮添加第一个房源吧！</p>
    </div>

    <div v-else class="cards-container">
      <div 
        class="rental-card" 
        v-for="rental in rentals" 
        :key="rental.id"
        :class="{
          'perfect-match': rental.is_perfect_match,
          'over-budget': rental.is_over_budget
        }"
      >
        <div class="card-header">
          <div class="header-top">
            <h2>{{ rental.community_name }}</h2>
            <div class="price">
              ¥{{ rental.rent_price }}
              <span>/月</span>
            </div>
          </div>
          <div class="card-meta">
            <span class="meta-item">
              <span class="meta-label">性价比</span>
              <span class="meta-value highlight">{{ rental.value_index }}</span>
            </span>
            <span class="meta-item" v-if="rental.composite_score > 0">
              <span class="meta-label">综合评分</span>
              <span class="meta-value">{{ rental.composite_score }} 星</span>
            </span>
          </div>
        </div>
        <div class="card-body">
          <div class="info-row">
            <span class="label">面积</span>
            <span class="value">{{ rental.area }} ㎡</span>
          </div>
          <div class="info-row" v-if="rental.floor">
            <span class="label">楼层</span>
            <span class="value">{{ rental.floor }} 层</span>
          </div>
          <div class="info-row" v-if="rental.orientation">
            <span class="label">朝向</span>
            <span class="value">{{ rental.orientation }}</span>
          </div>
          <div class="info-row" v-if="rental.commute_minutes">
            <span class="label">通勤时间</span>
            <span class="badge" :class="rental.commute_minutes <= 20 ? '' : 'warning'">
              {{ rental.commute_minutes }} 分钟
            </span>
          </div>
          <div class="info-row" v-if="rental.landlord_contact">
            <span class="label">房东联系方式</span>
            <span class="value">{{ rental.landlord_contact }}</span>
          </div>
        </div>
        <div class="card-ratings">
          <h4>我的评分</h4>
          <div class="ratings-grid">
            <div class="rating-item">
              <span class="rating-label">租金</span>
              <div class="star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="star"
                  :class="{ active: i <= (rental.ratings?.rent || 0) }"
                  @click="updateRating(rental.id, 'rent', i)"
                >★</span>
              </div>
            </div>
            <div class="rating-item">
              <span class="rating-label">面积</span>
              <div class="star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="star"
                  :class="{ active: i <= (rental.ratings?.area || 0) }"
                  @click="updateRating(rental.id, 'area', i)"
                >★</span>
              </div>
            </div>
            <div class="rating-item">
              <span class="rating-label">采光</span>
              <div class="star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="star"
                  :class="{ active: i <= (rental.ratings?.lighting || 0) }"
                  @click="updateRating(rental.id, 'lighting', i)"
                >★</span>
              </div>
            </div>
            <div class="rating-item">
              <span class="rating-label">通勤</span>
              <div class="star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="star"
                  :class="{ active: i <= (rental.ratings?.commute || 0) }"
                  @click="updateRating(rental.id, 'commute', i)"
                >★</span>
              </div>
            </div>
            <div class="rating-item">
              <span class="rating-label">安静</span>
              <div class="star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="star"
                  :class="{ active: i <= (rental.ratings?.quietness || 0) }"
                  @click="updateRating(rental.id, 'quietness', i)"
                >★</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="modal-overlay" v-if="showModal" @click.self="closeModal">
      <div class="modal-content">
        <div class="modal-header">
          <h3>新增房源</h3>
          <button class="btn-close" @click="closeModal">&times;</button>
        </div>

        <form @submit.prevent="submitForm">
          <div class="modal-body">
            <div class="form-group">
              <label>小区名称 <span>*</span></label>
              <input
                type="text"
                v-model="form.community_name"
                placeholder="请输入小区名称"
                required
              />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>月租金（元） <span>*</span></label>
                <input
                  type="number"
                  v-model.number="form.rent_price"
                  placeholder="3500"
                  min="0"
                  required
                />
              </div>
              <div class="form-group">
                <label>面积（㎡） <span>*</span></label>
                <input
                  type="number"
                  v-model.number="form.area"
                  placeholder="75.5"
                  min="0"
                  step="0.1"
                  required
                />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>楼层</label>
                <input
                  type="number"
                  v-model.number="form.floor"
                  placeholder="12"
                  min="1"
                />
              </div>
              <div class="form-group">
                <label>朝向</label>
                <select v-model="form.orientation">
                  <option value="">请选择</option>
                  <option value="朝南">朝南</option>
                  <option value="朝北">朝北</option>
                  <option value="朝东">朝东</option>
                  <option value="朝西">朝西</option>
                  <option value="南北通透">南北通透</option>
                  <option value="东南">东南</option>
                  <option value="西南">西南</option>
                </select>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>通勤时间（分钟）</label>
                <input
                  type="number"
                  v-model.number="form.commute_minutes"
                  placeholder="25"
                  min="0"
                />
              </div>
              <div class="form-group">
                <label>房东联系方式</label>
                <input
                  type="text"
                  v-model="form.landlord_contact"
                  placeholder="手机号/微信"
                />
              </div>
            </div>
          </div>

          <div class="form-footer">
            <button type="button" class="btn-cancel" @click="closeModal">
              取消
            </button>
            <button type="submit" class="btn-submit" :disabled="submitting">
              {{ submitting ? '提交中...' : '确认添加' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="toast.show" :class="['toast', toast.type]">
      {{ toast.message }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import axios from 'axios';

const rentals = ref([]);
const loading = ref(true);
const showModal = ref(false);
const submitting = ref(false);

const filters = ref({
  max_rent: null,
  min_area: null,
  max_commute: null,
  orientation: ''
});

const sortBy = ref('value_index');
const sortOrder = ref('desc');

const form = ref({
  community_name: '',
  rent_price: null,
  area: null,
  floor: null,
  orientation: '',
  commute_minutes: null,
  landlord_contact: ''
});

const toast = ref({
  show: false,
  message: '',
  type: 'success'
});

let toastTimer = null;
let filterTimer = null;

const showToast = (message, type = 'success') => {
  if (toastTimer) clearTimeout(toastTimer);
  toast.value = { show: true, message, type };
  toastTimer = setTimeout(() => {
    toast.value.show = false;
  }, 3000);
};

const fetchRentals = async () => {
  try {
    loading.value = true;
    const params = {};
    
    if (filters.value.max_rent) params.max_rent = filters.value.max_rent;
    if (filters.value.min_area) params.min_area = filters.value.min_area;
    if (filters.value.max_commute) params.max_commute = filters.value.max_commute;
    if (filters.value.orientation) params.orientation = filters.value.orientation;
    if (sortBy.value) params.sort_by = sortBy.value;
    if (sortOrder.value) params.sort_order = sortOrder.value;

    const response = await axios.get('/api/rentals', { params });
    if (response.data.success) {
      rentals.value = response.data.data;
    }
  } catch (error) {
    console.error('获取房源失败:', error);
    showToast('获取房源数据失败，请检查后端服务', 'error');
  } finally {
    loading.value = false;
  }
};

const applyFilters = () => {
  if (filterTimer) clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    fetchRentals();
  }, 300);
};

const resetFilters = () => {
  filters.value = {
    max_rent: null,
    min_area: null,
    max_commute: null,
    orientation: ''
  };
  sortBy.value = 'value_index';
  sortOrder.value = 'desc';
  fetchRentals();
};

const updateRating = async (rentalId, category, stars) => {
  try {
    const rental = rentals.value.find(r => r.id === rentalId);
    if (!rental) return;

    const currentRating = rental.ratings?.[category] || 0;
    const newRating = currentRating === stars ? 0 : stars;

    const ratings = {
      rent: rental.ratings?.rent || 0,
      area: rental.ratings?.area || 0,
      lighting: rental.ratings?.lighting || 0,
      commute: rental.ratings?.commute || 0,
      quietness: rental.ratings?.quietness || 0,
      [category]: newRating
    };

    const response = await axios.put(`/api/rentals/${rentalId}/ratings`, ratings);
    if (response.data.success) {
      showToast('评分更新成功！', 'success');
      fetchRentals();
    }
  } catch (error) {
    console.error('更新评分失败:', error);
    showToast('更新评分失败，请稍后重试', 'error');
  }
};

const resetForm = () => {
  form.value = {
    community_name: '',
    rent_price: null,
    area: null,
    floor: null,
    orientation: '',
    commute_minutes: null,
    landlord_contact: ''
  };
};

const closeModal = () => {
  showModal.value = false;
  resetForm();
};

const submitForm = async () => {
  if (!form.value.community_name || !form.value.rent_price || !form.value.area) {
    showToast('请填写必填项（小区名、租金、面积）', 'error');
    return;
  }

  try {
    submitting.value = true;
    const data = {
      community_name: form.value.community_name.trim(),
      rent_price: form.value.rent_price,
      area: form.value.area,
      floor: form.value.floor || null,
      orientation: form.value.orientation || null,
      commute_minutes: form.value.commute_minutes || null,
      landlord_contact: form.value.landlord_contact?.trim() || null
    };

    const response = await axios.post('/api/rentals', data);
    if (response.data.success) {
      showToast('房源添加成功！', 'success');
      closeModal();
      fetchRentals();
    }
  } catch (error) {
    console.error('添加房源失败:', error);
    const message = error.response?.data?.message || '添加失败，请稍后重试';
    showToast(message, 'error');
  } finally {
    submitting.value = false;
  }
};

onMounted(() => {
  fetchRentals();
});
</script>
