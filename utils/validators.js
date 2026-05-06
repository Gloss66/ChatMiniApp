/**
 * 类型转换和参数验证工具
 * 提供安全的类型转换方法和参数验证
 */
const Validators = {
  /**
   * 安全的整数转换
   * @param {*} value - 要转换的值
   * @param {number} defaultValue - 默认值，当转换失败时返回
   * @returns {number} 转换后的整数
   */
  safeInt(value, defaultValue = 0) {
    if (value === null || value === undefined || value === '') {
      return defaultValue
    }

    const parsed = parseInt(value, 10)
    return isNaN(parsed) ? defaultValue : parsed
  },

  /**
   * 安全的浮点数转换
   * @param {*} value - 要转换的值
   * @param {number} defaultValue - 默认值，当转换失败时返回
   * @returns {number} 转换后的浮点数
   */
  safeFloat(value, defaultValue = 0.0) {
    if (value === null || value === undefined || value === '') {
      return defaultValue
    }

    const parsed = parseFloat(value)
    return isNaN(parsed) ? defaultValue : parsed
  },

  /**
   * 验证ID参数（必须为正整数）
   * @param {*} id - 要验证的ID
   * @param {string} paramName - 参数名称，用于错误提示
   * @returns {number} 验证通过的ID
   * @throws {Error} 当ID无效时抛出错误
   */
  validateId(id, paramName = 'id') {
    const validId = this.safeInt(id)
    if (!validId || validId <= 0) {
      throw new Error(`Invalid ${paramName}: ${id}`)
    }
    return validId
  },

  /**
   * 验证字符串参数
   * @param {*} str - 要验证的字符串
   * @param {object} options - 验证选项
   * @param {boolean} options.required - 是否必填
   * @param {number} options.minLength - 最小长度
   * @param {number} options.maxLength - 最大长度
   * @returns {string} 验证通过的字符串
   * @throws {Error} 当字符串不符合要求时抛出错误
   */
  validateString(str, options = {}) {
    const { required = false, minLength = 0, maxLength = Infinity } = options

    // 检查必填
    if (required && (!str || str.trim() === '')) {
      throw new Error('该字段为必填项')
    }

    // 如果不是必填且为空，直接返回
    if (!str || str.trim() === '') {
      return ''
    }

    const trimmed = str.trim()

    // 检查最小长度
    if (minLength > 0 && trimmed.length < minLength) {
      throw new Error(`至少需要${minLength}个字符`)
    }

    // 检查最大长度
    if (maxLength < Infinity && trimmed.length > maxLength) {
      throw new Error(`最多允许${maxLength}个字符`)
    }

    return trimmed
  },

  /**
   * 验证枚举值
   * @param {*} value - 要验证的值
   * @param {Array} validValues - 有效的值列表
   * @param {*} defaultValue - 默认值
   * @returns {*} 验证通过的值
   */
  validateEnum(value, validValues, defaultValue) {
    if (value === null || value === undefined) {
      return defaultValue
    }

    if (validValues.includes(value)) {
      return value
    }

    return defaultValue
  },

  /**
   * 验证URL参数对象
   * @param {object} params - URL参数对象
   * @param {object} rules - 验证规则
   * @returns {object} 验证后的参数对象
   * @throws {Error} 当参数不符合规则时抛出错误
   */
  validateParams(params, rules) {
    const result = {}

    for (const [key, rule] of Object.entries(rules)) {
      const value = params[key]

      try {
        if (rule.type === 'int') {
          result[key] = rule.required
            ? this.validateId(value, key)
            : this.safeInt(value, rule.default || null)
        } else if (rule.type === 'string') {
          result[key] = this.validateString(value, {
            required: rule.required,
            minLength: rule.minLength,
            maxLength: rule.maxLength
          })
        } else if (rule.type === 'enum') {
          result[key] = this.validateEnum(value, rule.values, rule.default)
        } else {
          result[key] = value
        }
      } catch (error) {
        throw new Error(`${key}参数验证失败: ${error.message}`)
      }
    }

    return result
  }
}

module.exports = Validators
