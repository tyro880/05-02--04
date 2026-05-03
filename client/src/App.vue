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
            <option value="viewing_time">看房时间</option>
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
        <button 
          class="btn-compare-toggle" 
          :class="{ active: compareMode }"
          @click="toggleCompareMode"
        >
          <span v-if="!compareMode">⚖️ 对比</span>
          <span v-else>✕ 退出对比</span>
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
            'over-budget': rental.is_over_budget,
            'selected': selectedRentals.has(rental.id),
            'viewing-soon': isViewingSoon(rental)
          }"
        >
        <label class="checkbox-wrapper" v-if="compareMode">
          <input 
            type="checkbox" 
            class="card-checkbox"
            :checked="selectedRentals.has(rental.id)"
            @change="toggleSelection(rental.id)"
            @click.stop
          />
          <span class="checkmark"></span>
        </label>
        
        <div class="status-dropdown" v-if="!compareMode">
          <button 
            class="status-btn" 
            :class="getStatusClass(rental.status)"
            @click.stop="toggleStatusDropdown(rental.id)"
          >
            {{ rental.status || '设置状态' }}
            <span class="dropdown-arrow">▼</span>
          </button>
          <div 
            v-if="openStatusDropdownId === rental.id" 
            class="status-dropdown-menu"
            @click.stop
          >
            <button 
              v-for="statusOption in statusOptions" 
              :key="statusOption"
              class="status-option"
              :class="{ active: rental.status === statusOption }"
              @click.stop="updateStatus(rental.id, statusOption)"
            >
              {{ statusOption }}
            </button>
            <button 
              v-if="rental.status"
              class="status-option clear-status"
              @click.stop="updateStatus(rental.id, null)"
            >
              清除状态
            </button>
          </div>
        </div>
        
        <div class="viewing-reminder" v-if="isViewingSoon(rental)">
          📅 看房提醒
        </div>
        
        <div class="card-header" :class="{ 'compare-mode': compareMode }">
          <div class="header-top">
            <h2>{{ rental.community_name }}</h2>
            <div class="price real-expense-price">
              <div class="price-main">
                <span class="price-label">真实支出</span>
                <span class="price-value">¥{{ rental.real_monthly_expense }}</span>
                <span class="price-unit">/月</span>
              </div>
              <div class="price-sub" v-if="rental.rent_price !== rental.real_monthly_expense">
                租金 ¥{{ rental.rent_price }} + 杂费 ¥{{ rental.real_monthly_expense - rental.rent_price }}
              </div>
            </div>
          </div>
          <div class="card-meta">
            <span class="meta-item">
              <span class="meta-label">性价比</span>
              <span class="meta-value highlight">{{ rental.value_index }}</span>
            </span>
            <transition name="fade-scale">
              <span class="meta-item composite-score-item" v-show="rental.composite_score > 0">
                <span class="meta-label">综合评分</span>
                <span class="meta-value">{{ rental.composite_score }} 星</span>
              </span>
            </transition>
          </div>
          <div class="expense-breakdown" v-if="rental.real_monthly_expense > 0">
            <div class="expense-item">
              <span class="expense-label">租金</span>
              <span class="expense-value">¥{{ rental.rent_price }}</span>
            </div>
            <div class="expense-item" v-if="rental.property_fee > 0">
              <span class="expense-label">物业费</span>
              <span class="expense-value">¥{{ rental.property_fee }}</span>
            </div>
            <div class="expense-item" v-if="rental.internet_fee > 0">
              <span class="expense-label">网费</span>
              <span class="expense-value">¥{{ rental.internet_fee }}</span>
            </div>
            <div class="expense-item" v-if="rental.utility_estimate > 0">
              <span class="expense-label">水电</span>
              <span class="expense-value">¥{{ rental.utility_estimate }}</span>
            </div>
            <div class="expense-item" v-if="rental.commute_cost > 0">
              <span class="expense-label">通勤费</span>
              <span class="expense-value">¥{{ rental.commute_cost }}</span>
            </div>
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
                  @click.stop="updateRating(rental.id, 'rent', i)"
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
                  @click.stop="updateRating(rental.id, 'area', i)"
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
                  @click.stop="updateRating(rental.id, 'lighting', i)"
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
                  @click.stop="updateRating(rental.id, 'commute', i)"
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
                  @click.stop="updateRating(rental.id, 'quietness', i)"
                >★</span>
              </div>
            </div>
          </div>
        </div>
        <div class="viewing-info" v-if="rental.viewing_date || rental.viewing_time">
          <button class="btn-viewing" @click.stop="openViewingModal(rental)">
            📅 {{ formatViewingDateTime(rental) }}
          </button>
        </div>
        <div class="card-notes">
          <div class="notes-actions">
            <button class="btn-notes" @click.stop="openNotesModal(rental)">
              <span v-if="rental.notes">📝 {{ rental.notes }}</span>
              <span v-else>➕ 添加备注</span>
            </button>
            <button class="btn-viewing-edit" @click.stop="openViewingModal(rental)">
              <span v-if="rental.viewing_date">✏️ 修改看房时间</span>
              <span v-else>📅 设置看房时间</span>
            </button>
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

            <div class="form-section-header">
              <h4>💰 其他月费用</h4>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>物业费（元/月）</label>
                <input
                  type="number"
                  v-model.number="form.property_fee"
                  placeholder="200"
                  min="0"
                />
              </div>
              <div class="form-group">
                <label>网费（元/月）</label>
                <input
                  type="number"
                  v-model.number="form.internet_fee"
                  placeholder="50"
                  min="0"
                />
              </div>
              <div class="form-group">
                <label>水电预估（元/月）</label>
                <input
                  type="number"
                  v-model.number="form.utility_estimate"
                  placeholder="150"
                  min="0"
                />
              </div>
            </div>

            <div class="form-row" v-if="form.commute_minutes > 0">
              <div class="form-group full-width">
                <label class="helper-label">
                  🚇 通勤费预估：¥{{ calculateCommuteCost(form.commute_minutes) }}/月 
                  <span class="small-note">（按通勤分钟 × 0.5元计算）</span>
                </label>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group full-width">
                <label class="helper-label total-expense">
                  💸 预估真实月支出：¥{{ calculateRealMonthlyExpense(form) }}
                </label>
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

    <div class="compare-modal-overlay" v-if="showCompareModal" @click.self="closeCompareModal">
      <div class="compare-modal-content">
        <div class="compare-modal-header">
          <h3>⚖️ 房源对比</h3>
          <button class="btn-close" @click="closeCompareModal">&times;</button>
        </div>
        <div class="compare-modal-body">
          <div class="compare-grid" v-if="selectedRentalsList().length === 2">
            <div class="compare-column-header"></div>
            <div class="compare-column-header">
              <h4>{{ selectedRentalsList()[0]?.community_name }}</h4>
            </div>
            <div class="compare-column-header">
              <h4>{{ selectedRentalsList()[1]?.community_name }}</h4>
            </div>

            <div class="compare-row-label">月租金</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.rent_price, selectedRentalsList()[1]?.rent_price, 'rent_price') }"
            >
              <span class="price-value">¥{{ selectedRentalsList()[0]?.rent_price }}</span>
              <span class="diff-badge" v-if="getPriceDiffBadge(selectedRentalsList()[0]?.rent_price, selectedRentalsList()[1]?.rent_price) !== ''">
                {{ getPriceDiffBadge(selectedRentalsList()[0]?.rent_price, selectedRentalsList()[1]?.rent_price) }}
              </span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.rent_price, selectedRentalsList()[1]?.rent_price, 'rent_price') }"
            >
              <span class="price-value">¥{{ selectedRentalsList()[1]?.rent_price }}</span>
              <span class="diff-badge" v-if="getPriceDiffBadge(selectedRentalsList()[1]?.rent_price, selectedRentalsList()[0]?.rent_price) !== ''">
                {{ getPriceDiffBadge(selectedRentalsList()[1]?.rent_price, selectedRentalsList()[0]?.rent_price) }}
              </span>
            </div>

            <div class="compare-row-label">真实月支出</div>
            <div 
              class="compare-row-value"
              :class="{ 
                'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.real_monthly_expense, selectedRentalsList()[1]?.real_monthly_expense, 'rent_price'),
                'highlight-red': isRealExpenseDiffOver500(selectedRentalsList()[0], selectedRentalsList()[1])
              }"
            >
              <span class="price-value real-expense">¥{{ selectedRentalsList()[0]?.real_monthly_expense }}</span>
              <span class="diff-badge" v-if="getRealExpenseDiffBadge(selectedRentalsList()[0]?.real_monthly_expense, selectedRentalsList()[1]?.real_monthly_expense) !== ''">
                {{ getRealExpenseDiffBadge(selectedRentalsList()[0]?.real_monthly_expense, selectedRentalsList()[1]?.real_monthly_expense) }}
              </span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 
                'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.real_monthly_expense, selectedRentalsList()[1]?.real_monthly_expense, 'rent_price'),
                'highlight-red': isRealExpenseDiffOver500(selectedRentalsList()[0], selectedRentalsList()[1])
              }"
            >
              <span class="price-value real-expense">¥{{ selectedRentalsList()[1]?.real_monthly_expense }}</span>
              <span class="diff-badge" v-if="getRealExpenseDiffBadge(selectedRentalsList()[1]?.real_monthly_expense, selectedRentalsList()[0]?.real_monthly_expense) !== ''">
                {{ getRealExpenseDiffBadge(selectedRentalsList()[1]?.real_monthly_expense, selectedRentalsList()[0]?.real_monthly_expense) }}
              </span>
            </div>

            <div class="compare-row-label">面积</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.area, selectedRentalsList()[1]?.area, 'area') }"
            >
              <span>{{ selectedRentalsList()[0]?.area }} ㎡</span>
              <span class="diff-badge" v-if="getAreaDiffBadge(selectedRentalsList()[0]?.area, selectedRentalsList()[1]?.area) !== ''">
                {{ getAreaDiffBadge(selectedRentalsList()[0]?.area, selectedRentalsList()[1]?.area) }}
              </span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.area, selectedRentalsList()[1]?.area, 'area') }"
            >
              <span>{{ selectedRentalsList()[1]?.area }} ㎡</span>
              <span class="diff-badge" v-if="getAreaDiffBadge(selectedRentalsList()[1]?.area, selectedRentalsList()[0]?.area) !== ''">
                {{ getAreaDiffBadge(selectedRentalsList()[1]?.area, selectedRentalsList()[0]?.area) }}
              </span>
            </div>

            <div class="compare-row-label">楼层</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.floor, selectedRentalsList()[1]?.floor, 'floor') }"
            >
              <span>{{ selectedRentalsList()[0]?.floor || '-' }} 层</span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.floor, selectedRentalsList()[1]?.floor, 'floor') }"
            >
              <span>{{ selectedRentalsList()[1]?.floor || '-' }} 层</span>
            </div>

            <div class="compare-row-label">朝向</div>
            <div class="compare-row-value">
              <span>{{ selectedRentalsList()[0]?.orientation || '-' }}</span>
            </div>
            <div class="compare-row-value">
              <span>{{ selectedRentalsList()[1]?.orientation || '-' }}</span>
            </div>

            <div class="compare-row-label">通勤时间</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.commute_minutes, selectedRentalsList()[1]?.commute_minutes, 'commute_minutes') }"
            >
              <span>{{ selectedRentalsList()[0]?.commute_minutes || '-' }} 分钟</span>
              <span class="diff-badge" v-if="getCommuteDiffBadge(selectedRentalsList()[0]?.commute_minutes, selectedRentalsList()[1]?.commute_minutes) !== ''">
                {{ getCommuteDiffBadge(selectedRentalsList()[0]?.commute_minutes, selectedRentalsList()[1]?.commute_minutes) }}
              </span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.commute_minutes, selectedRentalsList()[1]?.commute_minutes, 'commute_minutes') }"
            >
              <span>{{ selectedRentalsList()[1]?.commute_minutes || '-' }} 分钟</span>
              <span class="diff-badge" v-if="getCommuteDiffBadge(selectedRentalsList()[1]?.commute_minutes, selectedRentalsList()[0]?.commute_minutes) !== ''">
                {{ getCommuteDiffBadge(selectedRentalsList()[1]?.commute_minutes, selectedRentalsList()[0]?.commute_minutes) }}
              </span>
            </div>

            <div class="compare-section-divider"></div>
            <div class="compare-section-divider">综合评分</div>
            <div class="compare-section-divider">综合评分</div>

            <div class="compare-row-label">性价比</div>
            <div class="compare-row-value">
              <span class="highlight-value">{{ selectedRentalsList()[0]?.value_index }}</span>
            </div>
            <div class="compare-row-value">
              <span class="highlight-value">{{ selectedRentalsList()[1]?.value_index }}</span>
            </div>

            <div class="compare-row-label">综合得分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.composite_score, selectedRentalsList()[1]?.composite_score, 'composite_score') }"
            >
              <span class="score-value">{{ selectedRentalsList()[0]?.composite_score || 0 }} 星</span>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.composite_score, selectedRentalsList()[1]?.composite_score, 'composite_score') }"
            >
              <span class="score-value">{{ selectedRentalsList()[1]?.composite_score || 0 }} 星</span>
            </div>

            <div class="compare-section-divider"></div>
            <div class="compare-section-divider">各维度评分</div>
            <div class="compare-section-divider">各维度评分</div>

            <div class="compare-row-label">租金评分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.rent, selectedRentalsList()[1]?.ratings?.rent, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[0]?.ratings?.rent || 0) }"
                >★</span>
              </div>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.rent, selectedRentalsList()[1]?.ratings?.rent, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[1]?.ratings?.rent || 0) }"
                >★</span>
              </div>
            </div>

            <div class="compare-row-label">面积评分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.area, selectedRentalsList()[1]?.ratings?.area, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[0]?.ratings?.area || 0) }"
                >★</span>
              </div>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.area, selectedRentalsList()[1]?.ratings?.area, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[1]?.ratings?.area || 0) }"
                >★</span>
              </div>
            </div>

            <div class="compare-row-label">采光评分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.lighting, selectedRentalsList()[1]?.ratings?.lighting, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[0]?.ratings?.lighting || 0) }"
                >★</span>
              </div>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.lighting, selectedRentalsList()[1]?.ratings?.lighting, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[1]?.ratings?.lighting || 0) }"
                >★</span>
              </div>
            </div>

            <div class="compare-row-label">通勤评分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.commute, selectedRentalsList()[1]?.ratings?.commute, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[0]?.ratings?.commute || 0) }"
                >★</span>
              </div>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.commute, selectedRentalsList()[1]?.ratings?.commute, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[1]?.ratings?.commute || 0) }"
                >★</span>
              </div>
            </div>

            <div class="compare-row-label">安静评分</div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.quietness, selectedRentalsList()[1]?.ratings?.quietness, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[0]?.ratings?.quietness || 0) }"
                >★</span>
              </div>
            </div>
            <div 
              class="compare-row-value"
              :class="{ 'highlight-diff': isValueSignificantlyDifferent(selectedRentalsList()[0]?.ratings?.quietness, selectedRentalsList()[1]?.ratings?.quietness, 'rating') }"
            >
              <div class="mini-star-rating">
                <span 
                  v-for="i in 5" 
                  :key="i"
                  class="mini-star"
                  :class="{ active: i <= (selectedRentalsList()[1]?.ratings?.quietness || 0) }"
                >★</span>
              </div>
            </div>

            <div class="compare-section-divider"></div>
            <div class="compare-section-divider">状态与日程</div>
            <div class="compare-section-divider">状态与日程</div>

            <div class="compare-row-label">房源状态</div>
            <div class="compare-row-value">
              <span 
                v-if="selectedRentalsList()[0]?.status" 
                :class="getCompareStatusClass(selectedRentalsList()[0]?.status)"
              >
                {{ selectedRentalsList()[0]?.status }}
              </span>
              <span v-else class="no-status">未设置</span>
            </div>
            <div class="compare-row-value">
              <span 
                v-if="selectedRentalsList()[1]?.status" 
                :class="getCompareStatusClass(selectedRentalsList()[1]?.status)"
              >
                {{ selectedRentalsList()[1]?.status }}
              </span>
              <span v-else class="no-status">未设置</span>
            </div>

            <div class="compare-row-label">看房时间</div>
            <div class="compare-row-value">
              <span v-if="selectedRentalsList()[0]?.viewing_date || selectedRentalsList()[0]?.viewing_time">
                📅 {{ formatViewingDateTime(selectedRentalsList()[0]) }}
              </span>
              <span v-else class="no-viewing">未设置</span>
            </div>
            <div class="compare-row-value">
              <span v-if="selectedRentalsList()[1]?.viewing_date || selectedRentalsList()[1]?.viewing_time">
                📅 {{ formatViewingDateTime(selectedRentalsList()[1]) }}
              </span>
              <span v-else class="no-viewing">未设置</span>
            </div>

            <div class="compare-section-divider"></div>
            <div class="compare-section-divider">备注</div>
            <div class="compare-section-divider">备注</div>

            <div class="compare-row-label">看房备注</div>
            <div class="compare-row-value compare-notes">
              <span v-if="selectedRentalsList()[0]?.notes">{{ selectedRentalsList()[0]?.notes }}</span>
              <span v-else class="no-notes">暂无备注</span>
            </div>
            <div class="compare-row-value compare-notes">
              <span v-if="selectedRentalsList()[1]?.notes">{{ selectedRentalsList()[1]?.notes }}</span>
              <span v-else class="no-notes">暂无备注</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="notes-modal-overlay" v-if="showNotesModal" @click.self="closeNotesModal">
      <div class="notes-modal-content">
        <div class="notes-modal-header">
          <h3>📝 备注</h3>
          <button class="btn-close" @click="closeNotesModal">&times;</button>
        </div>
        <div class="notes-modal-body">
          <textarea
            v-model="notesInput"
            placeholder="输入备注，比如：房东人很好、隔壁装修很吵..."
            rows="4"
            maxlength="200"
            autofocus
          ></textarea>
          <div class="char-count">{{ notesInput.length }}/200</div>
        </div>
        <div class="notes-modal-footer">
          <button class="btn-cancel" @click="closeNotesModal">取消</button>
          <button class="btn-submit" @click="saveNotes" :disabled="!editingNotesRentalId">保存</button>
        </div>
      </div>
    </div>

    <div class="viewing-modal-overlay" v-if="showViewingModal" @click.self="closeViewingModal">
      <div class="viewing-modal-content">
        <div class="viewing-modal-header">
          <h3>📅 看房日程</h3>
          <button class="btn-close" @click="closeViewingModal">&times;</button>
        </div>
        <div class="viewing-modal-body">
          <div class="form-group">
            <label>看房日期</label>
            <input
              type="date"
              v-model="viewingDate"
            />
          </div>
          <div class="form-group">
            <label>看房时间</label>
            <input
              type="time"
              v-model="viewingTime"
            />
          </div>
          <div v-if="viewingDate || viewingTime" class="viewing-preview">
            <span>📅 已设置：{{ formatViewingDateTimePreview(viewingDate, viewingTime) }}</span>
          </div>
        </div>
        <div class="viewing-modal-footer">
          <button class="btn-cancel" @click="closeViewingModal">取消</button>
          <button class="btn-clear" @click="clearViewingTime" :disabled="!editingViewingRentalId">清除</button>
          <button class="btn-submit" @click="saveViewingTime" :disabled="!editingViewingRentalId">保存</button>
        </div>
      </div>
    </div>

    <div v-if="compareMode && selectedRentals.size > 0" class="compare-bar">
      <div class="compare-info">
        <span>已选择 <strong>{{ selectedRentals.size }}</strong> 个房源</span>
        <span v-if="selectedRentals.size < 2" class="compare-hint">（请再选择 {{ 2 - selectedRentals.size }} 个进行对比）</span>
      </div>
      <div class="compare-actions">
        <button class="btn-clear" @click="clearSelection">
          清除选择
        </button>
        <button 
          class="btn-compare" 
          :disabled="selectedRentals.size !== 2"
          @click="openCompareModal"
        >
          ⚖️ 对比
        </button>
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
const selectedRentals = ref(new Set());
const showCompareModal = ref(false);
const compareMode = ref(false);
const showNotesModal = ref(false);
const editingNotesRentalId = ref(null);
const notesInput = ref('');
const showViewingModal = ref(false);
const editingViewingRentalId = ref(null);
const viewingDate = ref('');
const viewingTime = ref('');
const openStatusDropdownId = ref(null);

const statusOptions = ['已联系', '已看房', '待决定', '已放弃', '已预定'];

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
  landlord_contact: '',
  property_fee: null,
  internet_fee: null,
  utility_estimate: null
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

const toggleSelection = (rentalId) => {
  if (selectedRentals.value.has(rentalId)) {
    selectedRentals.value.delete(rentalId);
  } else {
    if (selectedRentals.value.size >= 2) {
      showToast('最多只能选择2个房源进行对比', 'error');
      return;
    }
    selectedRentals.value.add(rentalId);
  }
  selectedRentals.value = new Set(selectedRentals.value);
};

const clearSelection = () => {
  selectedRentals.value.clear();
  selectedRentals.value = new Set();
};

const toggleCompareMode = () => {
  compareMode.value = !compareMode.value;
  if (!compareMode.value) {
    clearSelection();
  }
};

const selectedRentalsList = () => {
  return rentals.value.filter(r => selectedRentals.value.has(r.id));
};

const openCompareModal = () => {
  if (selectedRentals.value.size === 2) {
    showCompareModal.value = true;
  }
};

const closeCompareModal = () => {
  showCompareModal.value = false;
};

const openNotesModal = (rental) => {
  editingNotesRentalId.value = rental.id;
  notesInput.value = rental.notes || '';
  showNotesModal.value = true;
};

const closeNotesModal = () => {
  showNotesModal.value = false;
  editingNotesRentalId.value = null;
  notesInput.value = '';
};

const saveNotes = async () => {
  if (!editingNotesRentalId.value) return;
  
  try {
    const response = await axios.put(`/api/rentals/${editingNotesRentalId.value}/notes`, {
      notes: notesInput.value.trim()
    });
    if (response.data.success) {
      showToast('备注保存成功！', 'success');
      closeNotesModal();
      fetchRentals();
    }
  } catch (error) {
    console.error('保存备注失败:', error);
    showToast('保存备注失败，请稍后重试', 'error');
  }
};

const getStatusClass = (status) => {
  if (!status) return '';
  switch (status) {
    case '已联系': return 'status-contacted';
    case '已看房': return 'status-viewed';
    case '待决定': return 'status-pending';
    case '已放弃': return 'status-denied';
    case '已预定': return 'status-booked';
    default: return '';
  }
};

const getCompareStatusClass = (status) => {
  if (!status) return '';
  switch (status) {
    case '已联系': return 'compare-status-contacted';
    case '已看房': return 'compare-status-viewed';
    case '待决定': return 'compare-status-pending';
    case '已放弃': return 'compare-status-denied';
    case '已预定': return 'compare-status-booked';
    default: return '';
  }
};

const toggleStatusDropdown = (rentalId) => {
  if (openStatusDropdownId.value === rentalId) {
    openStatusDropdownId.value = null;
  } else {
    openStatusDropdownId.value = rentalId;
  }
};

const updateStatus = async (rentalId, status) => {
  try {
    const response = await axios.put(`/api/rentals/${rentalId}/status`, {
      status
    });
    if (response.data.success) {
      openStatusDropdownId.value = null;
      showToast(status ? `状态已更新为：${status}` : '状态已清除', 'success');
      fetchRentals();
    }
  } catch (error) {
    console.error('更新状态失败:', error);
    showToast('更新状态失败，请稍后重试', 'error');
  }
};

const openViewingModal = (rental) => {
  editingViewingRentalId.value = rental.id;
  viewingDate.value = rental.viewing_date || '';
  viewingTime.value = rental.viewing_time || '';
  showViewingModal.value = true;
};

const closeViewingModal = () => {
  showViewingModal.value = false;
  editingViewingRentalId.value = null;
  viewingDate.value = '';
  viewingTime.value = '';
};

const saveViewingTime = async () => {
  if (!editingViewingRentalId.value) return;
  
  try {
    const response = await axios.put(`/api/rentals/${editingViewingRentalId.value}/viewing`, {
      viewing_date: viewingDate.value || null,
      viewing_time: viewingTime.value || null
    });
    if (response.data.success) {
      showToast('看房时间保存成功！', 'success');
      closeViewingModal();
      fetchRentals();
    }
  } catch (error) {
    console.error('保存看房时间失败:', error);
    showToast('保存看房时间失败，请稍后重试', 'error');
  }
};

const clearViewingTime = async () => {
  if (!editingViewingRentalId.value) return;
  
  try {
    const response = await axios.put(`/api/rentals/${editingViewingRentalId.value}/viewing`, {
      viewing_date: null,
      viewing_time: null
    });
    if (response.data.success) {
      showToast('看房时间已清除', 'success');
      closeViewingModal();
      fetchRentals();
    }
  } catch (error) {
    console.error('清除看房时间失败:', error);
    showToast('清除看房时间失败，请稍后重试', 'error');
  }
};

const formatViewingDateTime = (rental) => {
  if (!rental) return '';
  const date = rental.viewing_date;
  const time = rental.viewing_time;
  
  if (date && time) {
    return `${date} ${time}`;
  } else if (date) {
    return date;
  } else if (time) {
    return time;
  }
  return '';
};

const formatViewingDateTimePreview = (date, time) => {
  if (date && time) {
    return `${date} ${time}`;
  } else if (date) {
    return date;
  } else if (time) {
    return time;
  }
  return '';
};

const isViewingSoon = (rental) => {
  if (!rental || !rental.viewing_date) return false;
  
  const now = new Date();
  const viewingDateStr = rental.viewing_date;
  let viewingDateTime = new Date(viewingDateStr);
  
  if (rental.viewing_time) {
    const [hours, minutes] = rental.viewing_time.split(':').map(Number);
    viewingDateTime.setHours(hours, minutes, 0, 0);
  } else {
    viewingDateTime.setHours(0, 0, 0, 0);
  }
  
  const diffHours = (viewingDateTime - now) / (1000 * 60 * 60);
  return diffHours > 0 && diffHours <= 48;
};

const isValueSignificantlyDifferent = (val1, val2, type) => {
  if (val1 === null || val1 === undefined || val2 === null || val2 === undefined) {
    return false;
  }
  const num1 = Number(val1) || 0;
  const num2 = Number(val2) || 0;
  if (num1 === 0 && num2 === 0) return false;
  if (num1 === 0 || num2 === 0) return true;
  
  const diff = Math.abs(num1 - num2);
  const avg = (num1 + num2) / 2;
  const percentageDiff = (diff / avg) * 100;
  
  switch (type) {
    case 'rent_price':
      return percentageDiff >= 15 || diff >= 500;
    case 'area':
      return percentageDiff >= 20 || diff >= 15;
    case 'commute_minutes':
      return percentageDiff >= 25 || diff >= 10;
    case 'floor':
      return Math.abs(num1 - num2) >= 10;
    case 'composite_score':
      return Math.abs(num1 - num2) >= 1;
    case 'rating':
      return Math.abs(num1 - num2) >= 2;
    default:
      return percentageDiff >= 20;
  }
};

const getPriceDiffBadge = (current, other) => {
  if (!current || !other) return '';
  const diff = current - other;
  if (diff > 0) return `贵 ¥${diff}`;
  if (diff < 0) return `便宜 ¥${Math.abs(diff)}`;
  return '';
};

const getAreaDiffBadge = (current, other) => {
  if (!current || !other) return '';
  const diff = current - other;
  if (diff > 0) return `大 ${diff.toFixed(1)}㎡`;
  if (diff < 0) return `小 ${Math.abs(diff).toFixed(1)}㎡`;
  return '';
};

const getCommuteDiffBadge = (current, other) => {
  if (!current || !other) return '';
  const diff = current - other;
  if (diff > 0) return `远 ${diff} 分钟`;
  if (diff < 0) return `近 ${Math.abs(diff)} 分钟`;
  return '';
};

const isRealExpenseDiffOver500 = (rental1, rental2) => {
  if (!rental1 || !rental2) return false;
  const expense1 = rental1.real_monthly_expense || 0;
  const expense2 = rental2.real_monthly_expense || 0;
  return Math.abs(expense1 - expense2) > 500;
};

const getRealExpenseDiffBadge = (current, other) => {
  if (!current || !other) return '';
  const diff = current - other;
  if (diff > 0) return `贵 ¥${diff}`;
  if (diff < 0) return `便宜 ¥${Math.abs(diff)}`;
  return '';
};

const calculateCommuteCost = (commute_minutes) => {
  if (!commute_minutes || commute_minutes <= 0) return 0;
  return commute_minutes * 0.5;
};

const calculateRealMonthlyExpense = (rental) => {
  if (!rental) return 0;
  const rent = rental.rent_price || 0;
  const property = rental.property_fee || 0;
  const internet = rental.internet_fee || 0;
  const utility = rental.utility_estimate || 0;
  const commute = calculateCommuteCost(rental.commute_minutes);
  return rent + property + internet + utility + commute;
};

const calculateCompositeScore = (ratings) => {
  if (!ratings) return 0;
  const { rent, area, lighting, commute, quietness } = ratings;
  const values = [rent, area, lighting, commute, quietness].filter(v => v > 0);
  if (values.length === 0) return 0;
  return Number((values.reduce((sum, val) => sum + val, 0) / values.length).toFixed(1));
};

const updateRating = async (rentalId, category, stars) => {
  const rental = rentals.value.find(r => r.id === rentalId);
  if (!rental) return;

  const currentRating = rental.ratings?.[category] || 0;
  const newRating = currentRating === stars ? 0 : stars;

  const newRatings = {
    rent: rental.ratings?.rent || 0,
    area: rental.ratings?.area || 0,
    lighting: rental.ratings?.lighting || 0,
    commute: rental.ratings?.commute || 0,
    quietness: rental.ratings?.quietness || 0,
    [category]: newRating
  };

  const oldRatings = { ...rental.ratings };
  const oldCompositeScore = rental.composite_score;

  rental.ratings = newRatings;
  rental.composite_score = calculateCompositeScore(newRatings);
  rentals.value = [...rentals.value];

  try {
    const response = await axios.put(`/api/rentals/${rentalId}/ratings`, newRatings);
    if (!response.data.success) {
      throw new Error('服务器返回失败');
    }
  } catch (error) {
    console.error('更新评分失败:', error);
    rental.ratings = oldRatings;
    rental.composite_score = oldCompositeScore;
    rentals.value = [...rentals.value];
    showToast('评分保存失败，请稍后重试', 'error');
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
    landlord_contact: '',
    property_fee: null,
    internet_fee: null,
    utility_estimate: null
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
      landlord_contact: form.value.landlord_contact?.trim() || null,
      property_fee: form.value.property_fee || null,
      internet_fee: form.value.internet_fee || null,
      utility_estimate: form.value.utility_estimate || null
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
