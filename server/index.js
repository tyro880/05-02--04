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
    created_at: new Date().toISOString()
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
    created_at: new Date().toISOString()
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
    created_at: new Date().toISOString()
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
    created_at: new Date().toISOString()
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

app.get('/api/rentals', (req, res) => {
  try {
    const rentals = loadData();
    const sorted = [...rentals].sort((a, b) => 
      new Date(b.created_at) - new Date(a.created_at)
    );
    res.json({ success: true, data: sorted });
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
      landlord_contact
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
      created_at: new Date().toISOString()
    };

    const rentals = loadData();
    rentals.unshift(newRental);
    saveData(rentals);

    res.json({ success: true, data: newRental, message: '房源添加成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '添加房源失败', error: error.message });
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

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log(`API 地址: http://localhost:${PORT}/api/rentals`);
});
