// [lesson, title, level, prompt, starter, solution, examples, private checks]
export const labs = [
  [
    "tach-du-lieu",
    "Hẹn giờ nghỉ",
    "beginner",
    "Đọc tên một từ và số phút học nguyên không âm trên cùng một dòng. In tên và tổng số phút nếu nghỉ thêm 5 phút, cách nhau một dấu cách.",
    "name, minutes = input().split()",
    "name, minutes = input().split()\nprint(name, int(minutes)+5)",
    [
      ["An 25", "An 30"],
      ["Ha 0", "Ha 5"],
    ],
    [
      ["Lan   105", "Lan 110"],
      ["Minh 1", "Minh 6"],
    ],
  ],
  [
    "danh-sach",
    "Buổi học cuối tuần",
    "beginner",
    "Đọc một dòng gồm từ 1 đến 100 số phút học không âm. In thời lượng buổi cuối và tổng thời lượng, cách nhau một dấu cách.",
    "a = list(map(int, input().split()))",
    "a = list(map(int, input().split()))\nprint(a[-1],sum(a))",
    [
      ["10 5 2", "2 17"],
      ["6", "6 6"],
    ],
    [
      ["0 0 0", "0 0"],
      ["120 3 20 10", "10 153"],
    ],
  ],
  [
    "cat-lat",
    "Ba ngày gần nhất",
    "beginner",
    "Đọc một dòng gồm ít nhất một số nguyên không âm. In tổng của ba số cuối. Nếu ít hơn ba số, lấy tất cả.",
    "days = list(map(int,input().split()))",
    "days = list(map(int,input().split()))\nprint(sum(days[-3:]))",
    [
      ["9 2 3 4", "9"],
      ["1 4", "5"],
    ],
    [
      ["0", "0"],
      ["10 10 1 2 0", "3"],
    ],
  ],
  [
    "dem-theo-mon",
    "Thống kê lượt học",
    "intermediate",
    "Dòng đầu là các mã môn cách nhau bằng dấu cách. Dòng hai là một mã cần tìm. In số lần xuất hiện chính xác, phân biệt hoa thường.",
    "topics = input().split()\nkey = input()",
    "topics = input().split()\nkey = input()\ncounts = {}\nfor t in topics:\n    counts[t] = counts.get(t,0)+1\nprint(counts.get(key,0))",
    [
      ["py web py\npy", "2"],
      ["db js\npy", "0"],
    ],
    [
      ["A a a\na", "2"],
      ["py3 py30 py\npy", "1"],
    ],
  ],
  [
    "tap-hop",
    "Môn còn thiếu",
    "intermediate",
    "Đọc hai dòng mã môn. Dòng đầu là kế hoạch, dòng sau là các môn đã học. In số môn khác nhau trong kế hoạch chưa học. Dòng hai có thể trống.",
    "plan = set(input().split())",
    "plan = set(input().split())\ndone = set(input().split())\nprint(len(plan-done))",
    [
      ["A B C\nA A", "2"],
      ["A B\nB C", "1"],
    ],
    [
      ["W W\nW", "0"],
      ["A A B\n\n", "2"],
    ],
  ],
  [
    "doc-ban-ghi",
    "Vị trí đầu tiên",
    "beginner",
    "Đọc một dòng gồm các số phút nguyên không âm. In thứ tự ngày đầu tiên có ít nhất 30 phút học, tính từ 1. Nếu không có, in 0.",
    "values = map(int, input().split())",
    "values = map(int, input().split())\nfor i,n in enumerate(values,1):\n    if n >= 30:\n        print(i)\n        break\nelse:\n    print(0)",
    [
      ["10 30 50", "2"],
      ["29 1", "0"],
    ],
    [
      ["30", "1"],
      ["1 0 29 31", "4"],
    ],
  ],
  [
    "kiem-tra-du-lieu",
    "Bỏ qua bản ghi lỗi",
    "intermediate",
    "Đọc các mục cách nhau bởi khoảng trắng. Mỗi mục là số nguyên có thể âm hoặc dấu ?. Chỉ cộng các số không âm. In tổng.",
    "items = input().split()",
    "total=0\nfor raw in input().split():\n    try:\n        total+=max(0,int(raw))\n    except ValueError:\n        continue\nprint(total)",
    [
      ["5 ? 6", "11"],
      ["-5 4", "4"],
    ],
    [
      ["? ?", "0"],
      ["0 1 -1 8 ?", "9"],
    ],
  ],
  [
    "loc-du-lieu",
    "Số ngày đạt mục tiêu",
    "beginner",
    "Dòng đầu là số phút mục tiêu. Dòng hai là số phút học từng ngày. In số ngày đạt hoặc vượt mục tiêu. Mọi giá trị là số nguyên không âm.",
    "target = int(input())",
    "target = int(input())\nprint(sum(x>=target for x in map(int,input().split())))",
    [
      ["10\n9 10 11", "2"],
      ["20\n0", "0"],
    ],
    [
      ["0\n0 1 2", "3"],
      ["60\n60 60", "2"],
    ],
  ],
  [
    "sap-xep",
    "Ba thành tích cao nhất",
    "intermediate",
    "Đọc các điểm nguyên cách nhau bằng dấu cách. In tối đa ba điểm cao nhất, giảm dần, giữ điểm trùng, cách nhau một dấu cách.",
    "scores = list(map(int,input().split()))",
    "scores = list(map(int,input().split()))\nprint(*sorted(scores,reverse=True)[:3])",
    [
      ["2 5 4 1", "5 4 2"],
      ["6 6", "6 6"],
    ],
    [
      ["10 100 9 10", "100 10 10"],
      ["1", "1"],
    ],
  ],
  [
    "tong-tich-luy",
    "Tổng thời gian theo đoạn",
    "advanced",
    "Dòng đầu có từ 1 tới 1000 số phút nguyên không âm. Dòng hai là số truy vấn q từ 1 tới 100. Mỗi dòng sau chứa hai chỉ số l và r tính từ 1, l ≤ r, đều hợp lệ. In tổng từ ngày l tới r, kể cả hai đầu, mỗi kết quả một dòng.",
    "values = list(map(int,input().split()))",
    "p = [0]\nfor x in map(int,input().split()):\n    p.append(p[-1]+x)\nfor _ in range(int(input())):\n    l,r=map(int,input().split())\n    print(p[r]-p[l-1])",
    [
      ["3 5 2 6\n2\n2 3\n1 4", "7\n16"],
      ["0\n1\n1 1", "0"],
    ],
    [
      ["1 2 9\n2\n3 3\n1 2", "9\n3"],
      ["100 0 5 6\n1\n2 4", "11"],
    ],
  ],
  [
    "chuoi-ngay",
    "Kỷ lục chuyên cần",
    "intermediate",
    "Đọc một dòng số phút nguyên không âm. In số ngày liên tiếp dài nhất có thời lượng lớn hơn 0.",
    "best = run = 0",
    "best = run = 0\nfor n in map(int,input().split()):\n    run = run+1 if n>0 else 0\n    best=max(best,run)\nprint(best)",
    [
      ["1 1 0 1", "2"],
      ["0 0", "0"],
    ],
    [
      ["0 1 2 4", "3"],
      ["1 0 1 0 1", "1"],
    ],
  ],
  [
    "chia-ham",
    "Trung bình những ngày có học",
    "intermediate",
    "Đọc một dòng số phút nguyên không âm. Tính trung bình chỉ trên ngày có học, lấy phần nguyên. Nếu không học ngày nào, in 0.",
    "def average(values):\n    pass",
    "def average(values):\n    active = [v for v in values if v>0]\n    return sum(active)//len(active) if active else 0\nprint(average(map(int,input().split())))",
    [
      ["0 3 4", "3"],
      ["0", "0"],
    ],
    [
      ["5 5 0", "5"],
      ["9 0 8 0 0 3", "6"],
    ],
  ],
  [
    "kiem-thu",
    "Khoảng hợp lệ",
    "beginner",
    "Đọc ba số nguyên l, r và n trên một dòng với l ≤ r. In YES nếu n thuộc đoạn đóng từ l đến r, ngược lại in NO.",
    "l,r,n = map(int,input().split())",
    "l,r,n = map(int,input().split())\nprint('YES' if l<=n<=r else 'NO')",
    [
      ["1 5 1", "YES"],
      ["1 5 6", "NO"],
    ],
    [
      ["-2 0 0", "YES"],
      ["4 4 4", "YES"],
      ["0 2 -1", "NO"],
    ],
  ],
  [
    "du-an-python",
    "Báo cáo cuối tuần",
    "advanced",
    "Dòng đầu là số phiên n từ 1 tới 100. Mỗi phiên trên một dòng gồm tên môn (chữ cái ASCII, không dấu cách) và số phút nguyên không âm. Cộng thời lượng theo môn và in mỗi môn cùng tổng số phút trên một dòng, cách nhau một dấu cách. Sắp theo tên môn tăng dần theo thứ tự mặc định Python.",
    "n=int(input())",
    "total={}\nfor _ in range(int(input())):\n    k,v=input().split()\n    total[k]=total.get(k,0)+int(v)\nfor k in sorted(total):\n    print(k,total[k])",
    [
      ["3\nWeb 20\nPython 10\nWeb 5", "Python 10\nWeb 25"],
      ["1\nCSS 0", "CSS 0"],
    ],
    [
      ["3\nB 1\nA 1\nB 2", "A 1\nB 3"],
      ["2\nJS 10\nJS 90", "JS 100"],
    ],
  ],
];
