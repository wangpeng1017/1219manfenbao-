/** 下载模版里自带的示例内容（取自客户给的《有理数》范例），老师照着改 */
import type { PracticeContent, Question } from './practice'

const q = (
  no: string, type: string, stars: number, stem: string,
  options: string[], answer: number, source: string, score = 3,
): Question => ({ no, type, stars, stem, options, answer, source, score })

const node = (name: string, note: string, sectionNo = '') => ({ name, note, sectionNo })

const todo = (no: string, title: string) =>
  ({ no, title, tag: '', goal: '', passRate: 0, basis: '', mix: '', questions: [] as Question[] })

export const SAMPLE_PRACTICE: PracticeContent = {
  title: '有理数',
  goal: '能辨认、比较并运算有理数，借助数轴解决简单实际问题；形成运算准确、数形结合、推理辨析的核心能力。',
  passRate: 80,
  abilityCount: 5,
  framework: [
    {
      branch: '有关概念',
      nodes: [
        node('整数', '正整数、0、负整数', '1.1'),
        node('分数', '正分数、负分数', '1.1'),
        node('数轴', '原点、正方向、单位长度', '1.2'),
        node('相反数', '只有符号不同', '1.2'),
        node('绝对值', '|a|：a 或 0 或 -a', '1.2'),
        node('倒数', '乘积为 1 的两数', '1.5'),
        node('科学记数法', 'a×10ⁿ，1≤a<10', '1.6'),
        node('近似数', '四舍五入取近似', '1.7'),
      ],
    },
    {
      branch: '运算',
      nodes: [
        node('加法', '同号相加、异号相减', '1.4'),
        node('减法', 'a−b=a+(−b)', '1.4'),
        node('乘法', '同号得正、异号得负', '1.5'),
        node('除法', 'a÷b=a×1/b', '1.5'),
        node('乘方', '相同因数的积', '1.6'),
        node('运算顺序', '乘方→乘除→加减', '1.6'),
        node('运算律', '交换、结合、分配律', '1.6'),
      ],
    },
    { branch: '大小比较', nodes: [node('大小比较', '数轴右大；两负数绝对值大的小', '1.3')] },
    { branch: '用计算器运算', nodes: [node('计算器', '按键顺序与精确度')] },
  ],
  sections: [
    {
      no: '1.1',
      title: '正数和负数',
      tag: '理解·应用',
      goal: '能识别正负数，并用正负数表示相反意义的量。',
      passRate: 85,
      basis: '概念辨析与正负识别为主，直接选用课本例题及同位变式，确保新生首次接触即可上手；判断题专查「带负号就是负数」这一易错点。',
      mix: '识记识别 1 : 简单应用 1 : 情境应用 1 : 辨析判断 1',
      questions: [
        q('1.1-01', '识记识别类', 1, '下列各数中，是负数的是（ ）', ['3', '0', '-2', '1/2'], 2, '课本 P8'),
        q('1.1-02', '简单应用类', 2, '某天上海气温为零下 3℃，记作（ ）', ['+3℃', '-3℃', '0℃', '3℃'], 1, '练习册 A 组'),
        q('1.1-03', '情境应用类', 2, '下列各组量中，具有相反意义的是（ ）',
          ['向东走 5 米与向北走 3 米', '收入 100 元与支出 80 元', '水位上升 2 米与气温下降 2℃', '身高增长 3cm 与体重增加 2kg'],
          1, '课本 P10'),
        q('1.1-04', '辨析判断类', 3, '判断：「带负号的数一定是负数」，这句话（ ）', ['正确', '错误'], 1, '自编', 4),
      ],
    },
    {
      no: '1.2',
      title: '数轴、相反数和绝对值',
      tag: '数形·理解',
      goal: '能在数轴上定位有理数，求相反数与绝对值，并理解绝对值的几何意义。',
      passRate: 80,
      basis: '数轴画图与绝对值计算并重，配少量绝对值意义的理解题；易错点单列，不混入新授内容。',
      mix: '识记识别 1 : 简单应用 1 : 综合应用 1 : 辨析判断 1',
      questions: [q('1.2-01', '识记识别类', 1, '-5 的绝对值是（ ）', ['5', '-5', '1/5', '-1/5'], 0, '课本 P14')],
    },
    todo('1.3', '有理数的大小'),
    todo('1.4', '有理数的加减'),
    todo('1.5', '有理数的乘除'),
    todo('1.6', '有理数的乘方'),
    todo('1.7', '近似数'),
  ],
}
