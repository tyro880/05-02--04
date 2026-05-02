<template>
  <div class="container">
    <div class="header">
      <h1>🏠 租房管理系统</h1>
      <p>轻松管理你的看房记录，找到心仪的家</p>
    </div>

    <div class="action-bar">
      <div class="stats">
        共 <strong>{{ rentals.length }}</strong> 个房源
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
      <div class="rental-card" v-for="rental in rentals" :key="rental.id">
        <div class="card-header">
          <h2>{{ rental.community_name }}</h2>
          <div class="price">
            ¥{{ rental.rent_price }}
            <span>/月</span>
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
    const response = await axios.get('/api/rentals');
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
