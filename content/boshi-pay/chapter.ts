import type { Chapter } from "../../src/model.js";
import { campusCard } from "../campus-card.js";

export const boshi: Chapter = {
  "id": "boshi-pay",
  "revision": 5,
  "title": "泊石展务",
  "setting": "岗位：展务执行助理",
  "teaser": "面试说税前八千，签前先看清纸上怎么算。",
  "contact": {
    "name": "林悦",
    "role": "招聘 HR",
    "mark": "林"
  },
  "initialFiles": [
    "contract",
    "interview",
    "campusCard"
  ],
  "contract": "contract",
  "start": "opening",
  "source": {
    "title": "原型资料：劳动人事争议典型案例（第二批），案例 4",
    "url": "https://www.court.gov.cn/zixun/xiangqing/319151.html"
  },
  "documents": {
    "contract": {
      "name": "劳动合同",
      "detail": "编号：BS-2026-1102 · 固定期限劳动合同",
      "sections": [
        {
          "label": "签约双方",
          "lines": [
            {
              "id": "partyA",
              "text": "甲方（用人单位）：泊石展务服务有限公司（住所：本市展务大道 88 号；法定代表人：周明远）。"
            },
            {
              "id": "partyB",
              "text": "乙方（劳动者）：待签署前核验填载本人姓名、居民身份证号码及送达地址。甲乙双方依据《中华人民共和国劳动法》《中华人民共和国劳动合同法》等法律法规，协商一致订立本合同。"
            }
          ]
        },
        {
          "id": "term",
          "label": "01 · 合同期限",
          "lines": [
            {
              "id": "term",
              "text": "本合同为固定期限劳动合同，期限一年，拟自 2026 年 11 月 2 日起至 2027 年 11 月 1 日止（具体起止日期以乙方实际报到之日为准，并于正式签章文本中载明）。"
            },
            {
              "id": "probation",
              "text": "本合同约定试用期两个月，包含在劳动合同期限内，拟自 2026 年 11 月 2 日起至 2027 年 1 月 1 日止。"
            }
          ]
        },
        {
          "id": "role",
          "label": "02 · 工作内容与地点",
          "lines": [
            {
              "id": "role",
              "text": "乙方担任展务执行助理岗位，常驻工作地点为本市展务大道 88 号市展务中心（日常主要在二号馆办公；因展期需要在本市其他场馆临时协助的除外，变更岗位或跨市长期变更工作地点须经双方书面协商一致）。"
            },
            {
              "id": "duty",
              "text": "乙方主要工作内容包括展期现场签到核验、展务物料清点交接、展位布撤展现场协助及相关台账整理，应按岗位职责及现场运营规范完成工作。"
            }
          ]
        },
        {
          "id": "hours",
          "label": "03 · 工作时间与休息休假",
          "lines": [
            {
              "id": "hours",
              "text": "甲方对乙方实行标准工时工作制，每日工作时间不超过 8 小时、每周不超过 40 小时（正常工作时间为周一至周五 09:30—18:30，含 12:30—13:30 午休 1 小时），周六、周日原则上为休息日；乙方依法享有国家法定节假日及带薪年休假。因展期业务需要安排周六布撤展轮值的，由项目组提前通知并按当期排班执行。"
            },
            {
              "id": "record",
              "text": "日常出勤以公司考勤打卡记录为准；周六展馆现场的布撤展项目工时，由运营主管依据现场签到表按月汇总核对。"
            }
          ]
        },
        {
          "id": "salary",
          "label": "04 · 劳动报酬",
          "lines": [
            {
              "id": "quote",
              "text": "乙方税前月度薪酬标准为 8,000 元/月（人民币）；试用期工资依法不低于约定固定工资标准的 80% 且不低于本市最低工资标准。"
            },
            {
              "id": "basis",
              "text": "固定工资及项目津贴的具体构成、核算与发放条件，以本合同附件《项目岗薪酬确认单》为准。"
            },
            {
              "id": "payday",
              "text": "计薪周期为自然月（每月 1 日至当月末），上月工资于次月 10 日前以人民币银行转账方式发放至乙方实名账户；如遇法定节假日或休息日，提前至最近工作日发放，并同步提供明细工资单。"
            }
          ]
        },
        {
          "id": "insurance",
          "label": "05 · 社会保险与劳动保护",
          "lines": [
            {
              "id": "insurance",
              "text": "甲方自实际用工之日起三十日内，依法为乙方办理基本养老、基本医疗、失业、工伤及生育保险参保登记，并自用工当月起按时足额缴费，依法缴存住房公积金；个人应缴部分由甲方从当月工资中代扣代缴。"
            },
            {
              "id": "protection",
              "text": "甲方依法为乙方提供符合国家安全卫生标准的布撤展作业条件及必要现场防护用品，保障乙方在岗期间的劳动安全。"
            }
          ]
        },
        {
          "id": "copy",
          "label": "06 · 变更、解除与文本附件",
          "lines": [
            {
              "id": "copy",
              "text": "本合同附件《项目岗薪酬确认单》与本合同正文具有同等法律效力，须在签署前向乙方提供完整文本并与正文一并确认。"
            },
            {
              "id": "execution",
              "text": "本合同的变更、续订、解除及终止依照国家及本市有关劳动法律法规执行，协商变更内容须经甲乙双方书面确认；未尽事宜按国家及本市有关规定执行。本合同一式两份（或同等效力的电子签章文本），双方签章后生效，各执一份。"
            }
          ]
        }
      ]
    },
    "interview": {
      "name": "面试后聊天",
      "detail": "林悦 · 2026 年 10 月 26 日（面试当天）",
      "sections": [
        {
          "label": "2026 年 10 月 26 日 16:42",
          "lines": [
            {
              "id": "fixed",
              "text": "对，周一到周五正常出勤，税前固定 8,000 元。"
            },
            {
              "id": "extra",
              "text": "周六有布撤展的话，按实际出勤另外算，不从那八千里出。"
            },
            {
              "id": "joining",
              "text": "11 月 2 号报到先去二号馆，我让运营带你进场。"
            }
          ]
        }
      ]
    },
    campusCard,
    "payroll": {
      "name": "项目岗薪酬确认单",
      "detail": "泊石展务服务有限公司薪酬组 · 合同附件（适用期：2026 年 11 月 2 日起）",
      "sections": [
        {
          "label": "01 · 固定工资",
          "lines": [
            {
              "id": "fixed",
              "text": "标准工时（周一至周五正常出勤）税前固定工资为 6,800 元/月（人民币）。"
            }
          ]
        },
        {
          "label": "02 · 周末项目结算",
          "lines": [
            {
              "id": "extra",
              "text": "周末项目津贴为 1,200 元/月，须完成当月两次周六布撤展轮值后随当月工资发放，计入招聘所列的 8,000 元月度薪酬标准。"
            },
            {
              "id": "difference",
              "text": "上述项目津贴按月定额计发，不按周六实际出勤小时数折算或补差。"
            }
          ]
        },
        {
          "label": "03 · 计薪与发放",
          "lines": [
            {
              "id": "payday",
              "text": "计薪周期为自然月，上月工资于次月 10 日前以银行转账方式发放（遇法定节假日或休息日提前至最近工作日），各项明细于工资单单列。"
            }
          ]
        }
      ]
    },
    "roster": {
      "name": "11 月项目拟排班",
      "detail": "运营组 · 2026 年 11 月（未含场馆临时调整）",
      "sections": [
        {
          "label": "2026 年 11 月展期轮值拟排班",
          "lines": [
            {
              "id": "saturday",
              "text": "2026 年 11 月 7 日（周六）及 11 月 21 日（周六）09:00—18:00（含午休 1 小时）为二号馆布撤展日，展务执行助理须到场值守。"
            },
            {
              "id": "swap",
              "text": "本月轮值暂未安排调休补休；如遇场馆档期调整或展期取消，以运营组最新书面排班通知为准。"
            }
          ]
        }
      ]
    }
  },
  "amendments": {
    "fixed": {
      "title": "固定工资写入正文（试用期不折减）",
      "edited": "正常出勤的税前固定工资落成了 7,400 元/月，合同和确认单写的都是这个数，试用期也不打八折。",
      "open": "确认单上固定工资还是 6,800 元；要是按正文里试用期 80% 算，头两个月更只剩 5,440 元。",
      "lesson": "合同里写着八千的「月度薪酬标准」只是总包口径；要比固定工资，得把面试答应的固定数和确认单上真正的固定项摆在一起。",
      "recap": [
        { "document": "contract", "line": "quote" },
        { "document": "payroll", "line": "fixed" }
      ],
      "edits": [
        {
          "document": "contract",
          "line": "quote",
          "text": "乙方标准工时税前固定工资为 7,400 元/月（人民币），试用期工资按《项目岗薪酬确认单》固定工资项同等标准执行，不另打折，亦不另设津贴折抵。"
        },
        {
          "document": "payroll",
          "line": "fixed",
          "text": "标准工时（周一至周五正常出勤）税前固定工资为 7,400 元/月（人民币）。"
        },
        {
          "document": "payroll",
          "line": "extra",
          "unlessAmended": "weekend",
          "text": "周末项目津贴为 1,200 元/月，须完成当月两次周六布撤展轮值方可领取，不足两次不予发放。"
        }
      ]
    },
    "weekend": {
      "title": "周六按实际工时另结",
      "edited": "删掉了「做满两次才发」的门槛；周六没排补休的部分，按现场实际工时依法以休息日双倍加班标准另结。",
      "open": "确认单仍写着必须做满两次周六才发津贴，也不按小时折算。碰上第二场改期取消，第一场就白干了。",
      "lesson": "排班表只说明哪天要去现场，发不发钱得看确认单里的结算条件。口头说去一场算一场，不落进纸面就不算数。",
      "recap": [
        { "document": "contract", "line": "basis" },
        { "document": "payroll", "line": "extra" }
      ],
      "edits": [
        {
          "document": "contract",
          "line": "record",
          "text": "日常出勤以公司考勤打卡记录为准；周六展馆现场的布撤展实际工时由运营主管按现场签到记录并按月核对，未安排补休的，超出标准工时的加班报酬依据该记录依法另行结算。"
        },
        {
          "document": "contract",
          "line": "quote",
          "unlessAmended": "fixed",
          "text": "乙方标准工时税前固定工资按《项目岗薪酬确认单》的固定工资项执行（人民币，税前）；试用期工资依法不低于约定固定工资标准的 80% 且不低于本市最低工资标准。"
        },
        {
          "document": "contract",
          "line": "basis",
          "text": "周六布撤展超出标准工时且未安排补休的，依法按休息日加班工资标准（以本合同固定工资折算小时基数，不低于 200%）按实际工时另行结算，不计入固定工资，不设最低轮值次数。"
        },
        {
          "document": "payroll",
          "line": "extra",
          "text": "原固定周末项目津贴及当月两次轮值门槛取消。周六布撤展超出标准工时且未安排补休的，以固定工资折算小时基数，依法按不低于 200% 的休息日加班标准按实际工时另行结算。"
        },
        {
          "document": "payroll",
          "line": "difference",
          "text": "运营主管按月汇总确认周六现场实际工时，薪酬组于次月发薪时在工资单上单列「休息日加班费」项结算发放。"
        }
      ]
    },
    "timeRecords": {
      "title": "结算前核对本人周六工时",
      "edited": "每月发薪结算前（不晚于次月 5 日）运营会先把我自己的周六工时明细发来核对，漏记错记可找现场主管复核更正。",
      "open": "周六工时仍只在运营主管手里单方汇总，发薪前没有本人核对和更正渠道。",
      "lesson": "谈成了按实际工时结算，还得把「发薪前谁来核对工时记录」一并写稳。",
      "recap": [
        { "document": "contract", "line": "record" },
        { "document": "payroll", "line": "difference" }
      ],
      "edits": [
        {
          "document": "contract",
          "line": "record",
          "text": "日常出勤以公司考勤打卡记录为准；周六展馆现场的布撤展实际工时由运营主管按现场签到记录并按月核对。每月计薪结算前（不晚于次月 5 日）须向乙方提供本人明细，乙方发现漏记或错记的可向运营主管申请复核更正；超出标准工时的加班报酬按双方核对一致的记录依法另行结算。"
        },
        {
          "document": "payroll",
          "line": "difference",
          "text": "运营主管于每月计薪结算前（不晚于次月 5 日）向乙方提供本人周六实际工时明细并核对异议，薪酬组按核对一致的记录，于次月发薪时在工资单上单列「休息日加班费」项结算发放。"
        }
      ]
    }
  },
  "topics": {
    "term": {
      "label": "01 · 合同期限",
      "start": "ask_term"
    },
    "role": {
      "label": "02 · 工作内容与地点",
      "start": "ask_role"
    },
    "hours": {
      "label": "03 · 工作时间与休息休假",
      "start": "ask_hours",
      "amendments": [
        "weekend",
        "timeRecords"
      ],
      "followUps": [
        {
          "after": "timeRecords",
          "start": "ask_hours_1"
        },
        {
          "after": "weekend",
          "start": "ask_hours_2"
        }
      ]
    },
    "salary": {
      "label": "04 · 劳动报酬",
      "start": "ask_salary",
      "amendments": [
        "fixed"
      ],
      "followUps": [
        {
          "after": "fixed",
          "start": "ask_salary_1"
        }
      ]
    },
    "insurance": {
      "label": "05 · 社会保险与劳动保护",
      "start": "ask_insurance"
    },
    "copy": {
      "label": "06 · 变更、解除与文本附件",
      "start": "ask_copy"
    }
  },
  "clauseTopics": {
    "term": "term",
    "role": "role",
    "hours": "hours",
    "salary": "salary",
    "insurance": "insurance",
    "copy": "copy"
  },
  "endings": {
    "sign": {
      "title": "已签署当前版本",
      "detail": "落笔之后，合同与薪酬确认单的现行条款就会跟着我进二号馆。最后谈下的条件，我再核一遍。"
    },
    "leave": {
      "title": "未签署合同",
      "detail": "这次我先收手了。手里的记录和看出来的坑我都留着，下份 offer 还能用得上。"
    }
  },
  "proofs": {
    "fixedWindow": {
      "anchor": "reply",
      "preserveDraft": true,
      "steps": [
        "fixedWindow_step_1",
        "fixedWindow_step_2"
      ],
      "accepts": [
        {
          "lines": [
            "payroll.fixed",
            "interview.fixed"
          ],
          "go": "fixedWindow_right_1"
        }
      ],
      "mistakes": [
        {
          "lines": [
            "campusCard.card"
          ],
          "partial": true,
          "harmless": true,
          "go": "card_fixed"
        },
        {
          "lines": [
            "contract.quote",
            "payroll.fixed"
          ],
          "unlessAmended": "weekend",
          "go": "fixedWindow_mistake_1"
        },
        {
          "lines": [
            "contract.quote",
            "interview.fixed"
          ],
          "unlessAmended": "weekend",
          "go": "fixedWindow_mistake_2"
        }
      ],
      "wrong": "fixedWindow_wrong",
      "back": [
        {
          "ifFile": "payroll",
          "go": "payroll"
        },
        {
          "go": "salary"
        }
      ],
      "defer": {
        "text": "我先再核一遍文件",
        "go": "fixedWindow_defer"
      }
    },
    "weekendWindow": {
      "anchor": "reply",
      "preserveDraft": true,
      "steps": [
        "weekendWindow_step_1"
      ],
      "accepts": [
        {
          "lines": [
            "payroll.extra"
          ],
          "go": "weekendWindow_right_1"
        }
      ],
      "mistakes": [
        {
          "lines": [
            "campusCard.card"
          ],
          "partial": true,
          "harmless": true,
          "go": "card_weekend"
        },
        {
          "lines": [
            "roster.saturday"
          ],
          "go": "weekendWindow_mistake_1"
        },
        {
          "lines": [
            "interview.extra"
          ],
          "go": "weekendWindow_mistake_2"
        }
      ],
      "wrong": "weekendWindow_wrong",
      "back": [
        {
          "go": "weekend"
        }
      ],
      "defer": {
        "text": "我先再对一下单子",
        "go": "weekendWindow_defer"
      }
    }
  },
  "deadlocks": {
    "fixedBlocked": [
      {
        "ifFile": "payroll",
        "go": "payroll"
      },
      {
        "go": "salary"
      }
    ],
    "fixedOfferBlocked": [
      {
        "go": "fixedOfferOptions"
      }
    ],
    "weekendBlocked": [
      {
        "go": "weekend"
      }
    ]
  }
};
