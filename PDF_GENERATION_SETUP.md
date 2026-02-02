# PDF 工资单生成功能设置说明

## 安装依赖

在 `hrplatformbackend` 目录下运行以下命令安装 PDF 生成库：

```bash
npm install pdfkit @types/pdfkit
```

## 功能说明

### 1. 自动生成 PDF 工资单

系统现在支持从工资记录（PayrollRecord）自动生成美观的 PDF 工资单。

### 2. API 端点

- **POST `/api/payroll/generate`** - 生成单个工资单 PDF
  - Body: `{ recordId: number }`
  - 返回生成的工资单信息和下载链接

- **POST `/api/payroll/generate/bulk`** - 批量生成工资单 PDF（仅 HR_ADMIN）
  - Body: `{ recordIds: number[], period?: string }`
  - 返回生成结果统计

### 3. 前端功能

在工资单页面（`/payroll/payslip`）：
- 点击"สร้างสลิป PDF"按钮
- 选择要生成工资单的记录
- 系统自动生成 PDF 并保存到数据库
- 自动打开下载链接

### 4. PDF 模板特性

生成的 PDF 包含：
- 公司信息（如果已设置）
- 员工信息（姓名、员工编号、部门、职位）
- 工资明细（基本工资、加班费、奖金、津贴）
- 扣除项
- 净工资
- 双语支持（泰语/英语）
- 专业的排版和颜色设计

### 5. 文件存储

生成的 PDF 文件保存在：
- 路径：`uploads/documents/payslip-{employeeId}-{period}-{timestamp}.pdf`
- 数据库记录：自动创建 Payroll 记录

## 使用流程

1. 确保已有工资记录（PayrollRecord）
2. 在工资单页面点击"สร้างสลิป PDF"
3. 选择要生成的记录
4. 系统自动生成并保存 PDF
5. PDF 自动下载或可在列表中查看

## 注意事项

- 需要先有工资记录才能生成工资单
- 每个记录只能生成一次工资单（系统会检查是否已存在）
- 生成的 PDF 会自动保存到数据库，可在工资单列表中查看和下载
