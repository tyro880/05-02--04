const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const dataPath = path.join(__dirname, 'data.json');

const calculateCommuteCost = (commute_minutes) => {
  if (!commute_minutes || commute_minutes <= 0) return 0;
  return commute_minutes * 0.5;
};

const calculateRealMonthlyExpense = (rental) => {
  const { rent_price, property_fee, internet_fee, utility_estimate, commute_minutes } = rental;
  const rent = rent_price || 0;
  const property = property_fee || 0;
  const internet = internet_fee || 0;
  const utility = utility_estimate || 0;
  const commute = calculateCommuteCost(commute_minutes);
  return rent + property + internet + utility + commute;
};

const STATUS_OPTIONS = ['已联系', '已看房', '待决定', '已放弃', '已预定'];

const mockData = [
  {
    id: uuidv4(),
    community_name: '阳光花园',
    rent_price: 3500,
    area: 75.5,
    floor: 12,
    orientation: '朝南',
    commute_minutes: 25,
    landlord_contact: '13800138001',
    property_fee: 200,
    internet_fee: 50,
    utility_estimate: 150,
    created_at: new Date().toISOString(),
    ratings: {
      rent: 4,
      area: 3,
      lighting: 5,
      commute: 3,
      quietness: 4
    },
    notes: '',
    status: null,
    viewing_date: null,
    viewing_time: null
  },
  {
    id: uuidv4(),
    community_name: '星河湾小区',
    rent_price: 4200,
    area: 90.0,
    floor: 8,
    orientation: '朝北',
    commute_minutes: 18,
    landlord_contact: '13900139002',
    property_fee: 250,
    internet_fee: 60,
    utility_estimate: 180,
    created_at: new Date().toISOString(),
    ratings: {
      rent: 3,
      area: 4,
      lighting: 2,
      commute: 4,
      quietness: 3
    },
    notes: '',
    status: null,
    viewing_date: null,
    viewing_time: null
  },
  {
    id: uuidv4(),
    community_name: '东方明珠',
    rent_price: 5000,
    area: 110.0,
    floor: 20,
    orientation: '南北通透',
    commute_minutes: 10,
    landlord_contact: '13700137003',
    property_fee: 300,
    internet_fee: 80,
    utility_estimate: 200,
    created_at: new Date().toISOString(),
    ratings: {
      rent: 2,
      area: 5,
      lighting: 5,
      commute: 5,
      quietness: 4
    },
    notes: '',
    status: null,
    viewing_date: null,
    viewing_time: null
  },
  {
    id: uuidv4(),
    community_name: '恒大名都',
    rent_price: 3800,
    area: 85.5,
    floor: 15,
    orientation: '朝东',
    commute_minutes: 30,
    landlord_contact: '13600136004',
    property_fee: 180,
    internet_fee: 40,
    utility_estimate: 120,
    created_at: new Date().toISOString(),
    ratings: {
      rent: 3,
      area: 4,
      lighting: 4,
      commute: 2,
      quietness: 5
    },
    notes: '',
    status: null,
    viewing_date: null,
    viewing_time: null
  }
];

const loadData = () => {
  if (!fs.existsSync(dataPath)) {
    fs.writeFileSync(dataPath, JSON.stringify(mockData, null, 2), 'utf8');
    return mockData;
  }
  try {
    const data = fs.readFileSync(dataPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return mockData;
  }
};

const saveData = (data) => {
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8');
};

const calculateCompositeScore = (ratings) => {
  if (!ratings) return 0;
  const { rent, area, lighting, commute, quietness } = ratings;
  const values = [rent, area, lighting, commute, quietness].filter(v => v > 0);
  if (values.length === 0) return 0;
  return values.reduce((sum, val) => sum + val, 0) / values.length;
};

const calculateValueIndex = (rental) => {
  const { rent_price, area, commute_minutes } = rental;
  if (!rent_price || !area || !commute_minutes || area <= 0 || commute_minutes <= 0) {
    return 0;
  }
  return (rent_price / area / commute_minutes) * 100;
};

const checkPerfectMatch = (rental, filters) => {
  const { max_rent, min_area, max_commute, orientation } = filters;
  
  const hasAnyFilter = max_rent !== null || min_area !== null || max_commute !== null || orientation !== null;
  
  if (!hasAnyFilter) return false;
  
  if (max_rent && rental.rent_price > max_rent) return false;
  if (min_area && rental.area < min_area) return false;
  if (max_commute && rental.commute_minutes && rental.commute_minutes > max_commute) return false;
  if (orientation && rental.orientation !== orientation) return false;
  
  return true;
};

app.get('/api/rentals', (req, res) => {
  try {
    const rentals = loadData();
    const { 
      max_rent, 
      min_area, 
      max_commute, 
      orientation, 
      sort_by = 'value_index',
      sort_order = 'desc'
    } = req.query;

    const filters = {
      max_rent: max_rent ? Number(max_rent) : null,
      min_area: min_area ? Number(min_area) : null,
      max_commute: max_commute ? Number(max_commute) : null,
      orientation: orientation || null
    };

    const processed = rentals.map(rental => {
      const value_index = calculateValueIndex(rental);
      const composite_score = calculateCompositeScore(rental.ratings);
      const is_perfect_match = checkPerfectMatch(rental, filters);
      const is_over_budget = filters.max_rent && rental.rent_price > filters.max_rent;
      const real_monthly_expense = calculateRealMonthlyExpense(rental);
      const commute_cost = calculateCommuteCost(rental.commute_minutes);
      
      return {
        ...rental,
        value_index: Number(value_index.toFixed(2)),
        composite_score: Number(composite_score.toFixed(1)),
        is_perfect_match,
        is_over_budget,
        real_monthly_expense,
        commute_cost
      };
    });

    const getViewingDateTime = (rental) => {
      if (!rental.viewing_date) return null;
      const dateStr = rental.viewing_date;
      let dateTime = new Date(dateStr);
      
      if (rental.viewing_time) {
        const [hours, minutes] = rental.viewing_time.split(':').map(Number);
        dateTime.setHours(hours, minutes, 0, 0);
      } else {
        dateTime.setHours(0, 0, 0, 0);
      }
      
      return dateTime;
    };

    const sorted = [...processed].sort((a, b) => {
      if (sort_by === 'viewing_time') {
        const aDate = getViewingDateTime(a);
        const bDate = getViewingDateTime(b);
        const now = new Date();
        
        if (aDate && bDate) {
          const aIsPast = aDate < now;
          const bIsPast = bDate < now;
          
          if (aIsPast && !bIsPast) return 1;
          if (!aIsPast && bIsPast) return -1;
          
          if (!aIsPast && !bIsPast) {
            return aDate - bDate;
          }
          
          return bDate - aDate;
        }
        
        if (aDate) return -1;
        if (bDate) return 1;
        return 0;
      }
      
      if (a.is_perfect_match && !b.is_perfect_match) return -1;
      if (!a.is_perfect_match && b.is_perfect_match) return 1;
      
      if (a.is_over_budget && !b.is_over_budget) return 1;
      if (!a.is_over_budget && b.is_over_budget) return -1;
      
      let comparison = 0;
      
      if (sort_by === 'value_index') {
        comparison = a.value_index - b.value_index;
      } else if (sort_by === 'rent_price') {
        comparison = a.rent_price - b.rent_price;
      } else if (sort_by === 'area') {
        comparison = a.area - b.area;
      } else if (sort_by === 'composite_score') {
        comparison = a.composite_score - b.composite_score;
      } else {
        comparison = new Date(b.created_at) - new Date(a.created_at);
      }

      return sort_order === 'asc' ? comparison : -comparison;
    });

    res.json({ 
      success: true, 
      data: sorted,
      filters_applied: filters,
      sort_by,
      sort_order
    });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取房源失败', error: error.message });
  }
});

app.post('/api/rentals', (req, res) => {
  try {
    const {
      community_name,
      rent_price,
      area,
      floor,
      orientation,
      commute_minutes,
      landlord_contact,
      property_fee,
      internet_fee,
      utility_estimate
    } = req.body;

    if (!community_name || !rent_price || !area) {
      return res.status(400).json({ success: false, message: '小区名、租金和面积为必填项' });
    }

    const newRental = {
      id: uuidv4(),
      community_name,
      rent_price: Number(rent_price),
      area: Number(area),
      floor: floor ? Number(floor) : null,
      orientation: orientation || null,
      commute_minutes: commute_minutes ? Number(commute_minutes) : null,
      landlord_contact: landlord_contact || null,
      property_fee: property_fee ? Number(property_fee) : null,
      internet_fee: internet_fee ? Number(internet_fee) : null,
      utility_estimate: utility_estimate ? Number(utility_estimate) : null,
      created_at: new Date().toISOString(),
      ratings: {
        rent: 0,
        area: 0,
        lighting: 0,
        commute: 0,
        quietness: 0
      },
      notes: '',
      status: null,
      viewing_date: null,
      viewing_time: null
    };

    const rentals = loadData();
    rentals.unshift(newRental);
    saveData(rentals);

    res.json({ success: true, data: newRental, message: '房源添加成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '添加房源失败', error: error.message });
  }
});

app.put('/api/rentals/:id/ratings', (req, res) => {
  try {
    const { rent, area, lighting, commute, quietness } = req.body;
    
    const validateRating = (value) => {
      if (value === undefined || value === null) return 0;
      const num = Number(value);
      return isNaN(num) ? 0 : Math.max(0, Math.min(5, num));
    };

    const rentals = loadData();
    const index = rentals.findIndex(r => r.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ success: false, message: '房源不存在' });
    }

    rentals[index].ratings = {
      rent: validateRating(rent),
      area: validateRating(area),
      lighting: validateRating(lighting),
      commute: validateRating(commute),
      quietness: validateRating(quietness)
    };

    saveData(rentals);
    res.json({ success: true, data: rentals[index], message: '评分更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新评分失败', error: error.message });
  }
});

app.put('/api/rentals/:id/notes', (req, res) => {
  try {
    const { notes } = req.body;
    
    const rentals = loadData();
    const index = rentals.findIndex(r => r.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ success: false, message: '房源不存在' });
    }

    rentals[index].notes = notes || '';

    saveData(rentals);
    res.json({ success: true, data: rentals[index], message: '备注更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新备注失败', error: error.message });
  }
});

app.get('/api/rentals/:id', (req, res) => {
  try {
    const rentals = loadData();
    const rental = rentals.find(r => r.id === req.params.id);
    if (rental) {
      res.json({ success: true, data: rental });
    } else {
      res.status(404).json({ success: false, message: '房源不存在' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: '获取房源失败', error: error.message });
  }
});

app.put('/api/rentals/:id/status', (req, res) => {
  try {
    const { status } = req.body;
    
    if (status !== null && status !== undefined && !STATUS_OPTIONS.includes(status)) {
      return res.status(400).json({ success: false, message: '无效的状态值' });
    }

    const rentals = loadData();
    const index = rentals.findIndex(r => r.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ success: false, message: '房源不存在' });
    }

    rentals[index].status = status || null;

    saveData(rentals);
    res.json({ success: true, data: rentals[index], message: '状态更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新状态失败', error: error.message });
  }
});

app.put('/api/rentals/:id/viewing', (req, res) => {
  try {
    const { viewing_date, viewing_time } = req.body;

    const rentals = loadData();
    const index = rentals.findIndex(r => r.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ success: false, message: '房源不存在' });
    }

    rentals[index].viewing_date = viewing_date || null;
    rentals[index].viewing_time = viewing_time || null;

    saveData(rentals);
    res.json({ success: true, data: rentals[index], message: '看房时间更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新看房时间失败', error: error.message });
  }
});

app.delete('/api/rentals/:id', (req, res) => {
  try {
    const rentals = loadData();
    const index = rentals.findIndex(r => r.id === req.params.id);
    if (index !== -1) {
      rentals.splice(index, 1);
      saveData(rentals);
      res.json({ success: true, message: '房源删除成功' });
    } else {
      res.status(404).json({ success: false, message: '房源不存在' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: '删除房源失败', error: error.message });
  }
});

app.get('/api/status-options', (req, res) => {
  res.json({ success: true, data: STATUS_OPTIONS });
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log(`API 地址: http://localhost:${PORT}/api/rentals`);
});
