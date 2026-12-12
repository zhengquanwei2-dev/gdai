import React from 'react';
import { ArrowLeft, BookOpen, FileText, ShieldCheck, Sparkles } from 'lucide-react';
import type { AppRoute } from '../core/router';
import legalVersions from '../../../public/legal-versions.json';
import './policy.css';

type PolicyDocument = Extract<AppRoute, { page: 'policy' }>['document'];

type Section = { title: string; paragraphs: string[]; bullets?: string[] };
type DocumentContent = { title: string; intro: string; sections: Section[] };

const documentContent: Record<PolicyDocument, DocumentContent> = {
  terms: {
    title: '使用条款',
    intro: '请在创建账号和使用果冻AI 前阅读本条款。注册时勾选同意后，系统会记录所接受的条款版本和时间。',
    sections: [
      {
        title: '1. 账号与使用资格',
        paragraphs: [
          '你应提供准确的账号资料并妥善保管登录凭据。因账号凭据泄露或被他人使用产生的活动，请及时通过工单告知运营方。',
          '未成年人应在监护人同意和指导下使用；未满十四周岁的用户不得在未取得监护人同意的情况下提交个人信息。',
        ],
      },
      {
        title: '2. 合法使用与内容责任',
        paragraphs: ['你应遵守适用法律法规以及你所在地的规则，不得借助本服务从事违法活动或侵害他人权益。'],
        bullets: [
          '不得提交或传播侵害隐私、著作权、商标权、肖像权等权益的内容，除非你有相应授权。',
          '不得生成、存储或传播诈骗、恶意软件、攻击指令、暴力恐怖或其他违法违规内容。',
          '不得干扰服务运行、绕过访问控制、滥用接口或妨碍其他用户正常使用。',
        ],
      },
      {
        title: '3. 用户内容与公开分享',
        paragraphs: [
          '你保留对自己提交内容所享有的权利，并负责确认自己有权上传、处理和使用这些内容。为向你提供存储、编辑、转换、生成和展示功能，服务需要按你的操作处理相应内容。',
          '通过公开分享链接、模板市场或其他公开发布功能公开的内容，可能被获得链接或访问页面的他人查看、复制或保存。撤销链接或下架内容只能限制后续通过本站访问，无法收回他人已经保存的副本或外部缓存。',
        ],
      },
      {
        title: '4. AI 输出与第三方服务',
        paragraphs: [
          'AI 输出可能不准确、不完整、过时或与他人输出相似，也可能包含不适宜内容。你应独立核验输出，尤其不得将其直接作为医疗、法律、财务、安全或其他专业意见。',
          '你使用模型、语音、图像或其他第三方服务时，相关输入可能发送给你选择或部署配置的服务提供方。第三方服务的可用性、处理地点、保存期限和使用方式由其条款与隐私政策决定。',
        ],
      },
      {
        title: '5. 积分、服务变更与可用性',
        paragraphs: [
          '使用可能消耗积分或产生第三方服务费用。提交任务前请查看页面展示的消耗信息，并以账户账单和任务记录为准；任务失败、取消或供应商响应异常时的积分处理以系统记录和实际规则为准。如有疑问，可提交工单核查。',
          '模型供应商、网络、设备和系统维护可能影响功能。页面展示的功能、额度或价格可能调整；重大变化应以网站后续公示为准。',
        ],
      },
      {
        title: '6. 账号限制与请求处理',
        paragraphs: [
          '如账号存在明显违规、滥用风险或安全问题，运营方可按适用规则限制相关功能并进行必要核查。你可以通过「工单帮助」或发送邮件至 811665429@qq.com 提交问题、申诉、纠错、账号注销或数据删除请求。为保护账号和数据，处理前可能需要核验你的身份。',
        ],
      },
      {
        title: '7. 条款更新',
        paragraphs: [
          '本页会标注当前版本日期。更新后的条款适用于其标注的生效日期之后的使用；如你不同意更新内容，请停止使用相关服务，并在需要时提交工单处理账号或数据请求。',
        ],
      },
    ],
  },
  privacy: {
    title: '隐私说明',
    intro: '本说明介绍果冻AI 当前实现中会处理哪些信息、如何用于服务运行，以及你需要留意的第三方数据流。',
    sections: [
      {
        title: '1. 我们处理的信息',
        paragraphs: ['为运行账号和创作功能，系统会处理与你实际使用功能相关的信息，可能包括：'],
        bullets: [
          '账号信息：用户名、昵称、你自愿填写的联系邮箱，以及密码的 scrypt 哈希值（不是明文密码）。',
          '登录与安全信息：会话令牌的哈希、会话创建和使用时间、登录 IP 地址及浏览器标识；登录 Cookie 由浏览器以 HttpOnly 方式保存。',
          '创作内容：你提交的提示词、对话、项目资料、上传文件、工作流、生成结果和你保存的配置。',
          '交易与支持信息：积分使用记录、任务状态、工单内容；若你提交密码重置申请，所填联系方式和备注会写入管理员通知及审计记录。',
          '运行记录：为安全、计量和排障而生成的请求、操作与服务状态记录。不同日志的字段和保留时间并不相同。',
          '创作体验统计会记录随机访客和会话编号、访问来源、设备类别、页面速度、试做与下载操作。登录后可关联账号，保存到项目后可关联项目编号。试做记录保留约十四天，页面速度和访问明细保留七个自然日。你可以撤销作品采用标记和复用反馈。',
          '浏览器本地数据：部分草稿、提示词历史、界面和工坊偏好会保存在你当前浏览器的本地存储中。清除浏览器的本站点数据会移除这些本地内容；共用设备时请注意保护本地会话与创作资料。',
        ],
      },
      {
        title: '2. 使用目的与存储位置',
        paragraphs: [
          '信息用于登录与账号管理、保存和同步你的项目、调用创作功能、计算积分、处理支持请求、保护服务安全及排查故障。网站服务端会将账户和创作数据保存到其数据库及项目文件存储中。',
          '为完成 AI 生成，你提交的提示词、文件或相关项目数据可能被发送到你选择、管理员配置或自行部署的模型及其他第三方服务。该服务可能位于你所在地区以外，其数据处理规则由其运营方决定。请在使用前查看其隐私政策，不要提交无权处理或不希望交由该提供方处理的信息。',
        ],
      },
      {
        title: '3. 保留与删除',
        paragraphs: [
          '登录会话最长保留三十天，过期后会清理。删除的项目进入回收站，相关回收快照保留三十天后清理；单个素材删除也会建立限期恢复快照。你手动创建的普通备份没有统一的自动过期时间。',
          '其他账号、工单、运行和审计记录的保留时间取决于提供服务、安全核查、纠纷处理及适用法律要求。你可以通过工单或邮箱申请删除账号及相关数据；处理范围和时间将结合身份核验及适用法律要求向你说明。',
        ],
      },
      {
        title: '4. 访问控制与安全措施',
        paragraphs: [
          '密码以 scrypt 哈希形式保存；会话令牌以哈希形式写入数据库，浏览器 Cookie 设置 HttpOnly 和 SameSite=Lax，并在 HTTPS 下设置 Secure。服务对项目和素材执行用户/工作区访问检查。自带服务密钥按应用的密钥封装逻辑保存。',
          '登录、注册和密码重置申请会使用限时、一次性的算术校验，以减少自动化滥用；这项基础校验不能识别所有自动化请求。',
          '这些实现措施不能消除全部风险。部署环境、服务器管理员、备份、终端安全及所选第三方服务也会影响数据安全。公开分享或发布到模板市场的内容可按你设置的范围被他人访问。',
        ],
      },
      {
        title: '5. 你的选择与请求',
        paragraphs: [
          '你可以在账号设置中更正昵称、邮箱等资料，也可以在相关项目页面删除内容或撤销分享。访问、更正、注销账号或删除数据的请求，可通过「工单帮助」或发送邮件至 811665429@qq.com 提交。邮件入口无需登录，请描述请求内容并提供便于核验的账号信息，勿发送密码、验证码或服务密钥。',
        ],
      },
      {
        title: '6. 运营主体信息',
        paragraphs: [
          '运营主体名称：果冻创意AI。客服及隐私事务联系邮箱：811665429@qq.com。你可以通过该邮箱提出个人信息相关问题、投诉和权利请求。',
        ],
      },
    ],
  },
  'ai-disclaimer': {
    title: 'AI 内容免责声明',
    intro: '果冻AI 的模型输出由所选模型或第三方服务生成。请将它视为辅助材料，而不是经过人工审查的事实或专业意见。',
    sections: [
      {
        title: '1. 输出可能出错',
        paragraphs: [
          '模型可能编造事实、误解上下文、遗漏重要信息、生成偏见或不适当内容，也可能给出已经过时的建议。输出看起来完整或有说服力，并不代表其真实、准确、合法或适合你的用途。',
        ],
      },
      {
        title: '2. 重要决定请独立核实',
        paragraphs: [
          '不要仅凭模型输出作出医疗诊断或治疗、法律判断、投资或财务交易、人身安全、招聘、教育资格或其他会对个人产生重大影响的决定。请咨询具备相应资质的专业人士，并核验来源、计算和事实。',
        ],
      },
      {
        title: '3. 使用与发布由你负责',
        paragraphs: [
          '使用前请检查输出是否侵犯他人著作权、商标、肖像、隐私或其他权益，并确认你有权使用输入素材。模型输出可能与他人作品相似，果冻AI 不保证输出的唯一性、可版权性或适合商业使用。',
          '你对提交的输入、选择的生成方式、后续编辑以及公开发布承担相应责任。请遵守适用法律、平台规则和第三方服务条款，并在合适场景中清楚说明内容由 AI 生成或辅助生成。',
        ],
      },
      {
        title: '4. 第三方模型与服务',
        paragraphs: [
          '模型能力、内容过滤、数据处理和服务稳定性取决于你选择或部署的服务商。使用前请查看对应提供商的条款和隐私政策；不要提交敏感个人信息、机密资料或你无权处理的第三方数据。',
        ],
      },
      {
        title: '5. 非专业建议',
        paragraphs: [
          '果冻AI 的输出不构成医疗、法律、金融、税务、心理、工程或其他受监管领域的专业服务或建议。遇到紧急情况或高风险事项，请直接联系当地专业机构。',
        ],
      },
    ],
  },
};

export function PolicyPage({ document }: { document: PolicyDocument }) {
  const content = documentContent[document];
  const policyVersion = legalVersions[document === 'ai-disclaimer' ? 'aiDisclaimer' : document];
  return (
    <div className="gd-policy-page">
      <header className="gd-policy-header">
        <a href="/auth" className="gd-policy-brand" aria-label="返回果冻AI 登录页">
          <img src="/brand.svg" alt="" width="30" height="30" />
          <span>果冻AI</span>
        </a>
        <a href="/auth" className="gd-policy-back"><ArrowLeft size={16} /> 返回账号页</a>
      </header>

      <main className="gd-policy-main">
        <div className="gd-policy-eyebrow">
          {document === 'terms' ? <BookOpen size={15} /> : document === 'privacy' ? <ShieldCheck size={15} /> : <Sparkles size={15} />}
          服务说明
        </div>
        <h1>{content.title}</h1>
        <p className="gd-policy-version">版本日期：{policyVersion}</p>
        <p className="gd-policy-intro">{content.intro}</p>

        <nav className="gd-policy-tabs" aria-label="服务说明目录">
          <a href="/terms" aria-current={document === 'terms' ? 'page' : undefined}><BookOpen size={15} /> 使用条款</a>
          <a href="/privacy" aria-current={document === 'privacy' ? 'page' : undefined}><ShieldCheck size={15} /> 隐私说明</a>
          <a href="/ai-disclaimer" aria-current={document === 'ai-disclaimer' ? 'page' : undefined}><FileText size={15} /> AI 内容免责声明</a>
        </nav>

        <article key={document} className="gd-policy-content">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
            </section>
          ))}
        </article>

        <footer className="gd-policy-footer">
          <span>果冻创意AI · <a href="mailto:811665429@qq.com">客服与隐私事务邮箱</a></span>
          <a href="/auth">返回账号页</a>
        </footer>
      </main>
    </div>
  );
}
