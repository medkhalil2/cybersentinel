import { DetectionRule } from '../models/index.js';
import { detectionService } from '../services/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { escapeRegExp } from '../utils/regex.js';

export const listRules = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    eventType,
    severity,
    enabled,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const query = {};
  if (eventType) query.eventType = eventType;
  if (severity) query.severity = severity;
  if (enabled !== undefined) query.enabled = enabled === 'true';
  if (search) {
    const pattern = { $regex: escapeRegExp(search), $options: 'i' };
    query.$or = [{ name: pattern }, { description: pattern }];
  }

  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

  const [rules, total] = await Promise.all([
    DetectionRule.find(query)
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    DetectionRule.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: rules,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

export const getRule = asyncHandler(async (req, res) => {
  const rule = await DetectionRule.findById(req.params.id)
    .populate('createdBy', 'name email')
    .lean();

  if (!rule) {
    return res.status(404).json({
      success: false,
      error: 'Rule not found',
      code: 'RULE_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    data: rule,
  });
});

export const createRule = asyncHandler(async (req, res) => {
  const rule = await DetectionRule.create({
    ...req.body,
    createdBy: req.userId,
  });

  res.status(201).json({
    success: true,
    data: rule,
  });
});

export const updateRule = asyncHandler(async (req, res) => {
  const rule = await DetectionRule.findByIdAndUpdate(
    req.params.id,
    { $set: req.body, $inc: { version: 1 } },
    { new: true, runValidators: true }
  );

  if (!rule) {
    return res.status(404).json({
      success: false,
      error: 'Rule not found',
      code: 'RULE_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    data: rule,
  });
});

export const toggleRuleStatus = asyncHandler(async (req, res) => {
  const rule = await DetectionRule.findByIdAndUpdate(
    req.params.id,
    { enabled: req.body.enabled },
    { new: true }
  );

  if (!rule) {
    return res.status(404).json({
      success: false,
      error: 'Rule not found',
      code: 'RULE_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    data: rule,
  });
});

export const deleteRule = asyncHandler(async (req, res) => {
  const rule = await DetectionRule.findByIdAndDelete(req.params.id);

  if (!rule) {
    return res.status(404).json({
      success: false,
      error: 'Rule not found',
      code: 'RULE_NOT_FOUND',
    });
  }

  res.json({
    success: true,
    message: 'Rule deleted successfully',
  });
});

export const testRule = asyncHandler(async (req, res) => {
  const { ruleConfig, sampleEvents } = req.body;
  
  if (!ruleConfig || !sampleEvents || !Array.isArray(sampleEvents)) {
    return res.status(400).json({
      success: false,
      error: 'ruleConfig and sampleEvents array are required',
      code: 'INVALID_TEST_REQUEST',
    });
  }

  const result = await detectionService.testRule(ruleConfig, sampleEvents);
  
  res.json({
    success: true,
    data: result,
  });
});