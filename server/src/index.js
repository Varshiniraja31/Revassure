require('dotenv').config();
const express = require('express');
const cors = require('cors');
const overviewRoutes = require('./routes/overview');
const revenueAnalyticsRoutes = require('./routes/revenueAnalytics');
const duplicatePaymentsListRoutes = require('./routes/duplicatePaymentsList');
const terminalRiskListRoutes = require('./routes/terminalRiskList');
const terminalFailuresRoutes = require('./routes/terminalFailures');
const missedRevenueListRoutes = require('./routes/missedRevenueList');
const cardBrandsRoutes = require('./routes/cardBrands');
const auditSearchRoutes = require('./routes/auditSearch');
const dataQualityDetailedRoutes = require('./routes/dataQualityDetailed');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', overviewRoutes);
app.use('/api', revenueAnalyticsRoutes);
app.use('/api', duplicatePaymentsListRoutes);
app.use('/api', terminalRiskListRoutes);
app.use('/api', terminalFailuresRoutes);
app.use('/api', missedRevenueListRoutes);
app.use('/api', cardBrandsRoutes);
app.use('/api', auditSearchRoutes);
app.use('/api', dataQualityDetailedRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`RevAssure server listening on http://localhost:${port}`));
